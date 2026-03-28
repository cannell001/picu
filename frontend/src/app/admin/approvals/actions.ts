"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { canApproveRole } from "@/lib/auth/approval-rules";
import { APPROVAL_STATUS } from "@/lib/constants/approval-status";
import { APP_ROLES } from "@/lib/constants/roles";
import { APP_ROUTES } from "@/lib/constants/routes";
import { DB_TABLES } from "@/lib/constants/tables";
import { sendApprovalGrantedNotification, sendRejectionNotification } from "@/lib/services/approval-notification-service";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { ProfileRow } from "@/types/supabase";

type ApprovalGateProfile = Pick<ProfileRow, "role" | "approval_status">;
type NotificationProfile = Pick<ProfileRow, "id" | "role" | "email">;

function buildActionRoute({ notice, error }: { notice?: string; error?: string }) {
  const params = new URLSearchParams();

  if (notice) {
    params.set("notice", notice);
  }

  if (error) {
    params.set("error", error);
  }

  const serialized = params.toString();
  return serialized ? `${APP_ROUTES.ADMIN_APPROVALS}?${serialized}` : APP_ROUTES.ADMIN_APPROVALS;
}

function normalizeApprovalStatus(rawStatus: string | null | undefined) {
  const status = rawStatus?.toLowerCase().trim();

  if (status === APPROVAL_STATUS.APPROVED) {
    return APPROVAL_STATUS.APPROVED;
  }

  if (status === APPROVAL_STATUS.REJECTED) {
    return APPROVAL_STATUS.REJECTED;
  }

  return APPROVAL_STATUS.PENDING;
}

async function updateApprovalStatus(formData: FormData, nextStatus: "approved" | "rejected") {
  const profileId = String(formData.get("profileId") ?? "").trim();
  const rejectionReason = String(formData.get("rejectionReason") ?? "").trim();

  if (!profileId) {
    redirect(buildActionRoute({ error: "Missing target account. Please try again." }));
  }

  if (nextStatus === APPROVAL_STATUS.REJECTED && rejectionReason.length < 5) {
    redirect(buildActionRoute({ error: "Rejection reason must be at least 5 characters." }));
  }

  const supabase = await getSupabaseServerClient();
  const adminSupabase = getSupabaseAdminClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(APP_ROUTES.LOGIN);
  }

  const { data: approverProfile, error: approverError }: { data: ApprovalGateProfile | null; error: unknown } = await supabase
    .from(DB_TABLES.PROFILES)
    .select("role,approval_status")
    .eq("id", user.id)
    .maybeSingle();

  if (approverError) {
    console.error("[admin/approvals] Failed to resolve approver profile", {
      actorUserId: user.id,
      error: approverError
    });
    redirect(buildActionRoute({ error: "Unable to validate your admin permissions right now." }));
  }

  if (!approverProfile) {
    redirect(APP_ROUTES.PENDING_APPROVAL);
  }

  if (approverProfile.role !== APP_ROLES.SUPER_ADMIN) {
    redirect(APP_ROUTES.ACCESS_DENIED);
  }

  if (normalizeApprovalStatus(approverProfile.approval_status) === APPROVAL_STATUS.REJECTED) {
    redirect(APP_ROUTES.ACCESS_DENIED);
  }

  const { data: targetProfile, error: targetError } = await adminSupabase
    .from(DB_TABLES.PROFILES)
    .select("id,role,email")
    .eq("id", profileId)
    .maybeSingle();

  if (targetError || !targetProfile) {
    console.error("[admin/approvals] Failed to resolve target profile", {
      actorUserId: user.id,
      targetProfileId: profileId,
      nextStatus,
      error: targetError
    });

    redirect(buildActionRoute({ error: "We could not find that account anymore. Please refresh and try again." }));
  }

  const typedTargetProfile = targetProfile as NotificationProfile;

  if (!canApproveRole(approverProfile.role, typedTargetProfile.role)) {
    redirect(buildActionRoute({ error: "You are not allowed to process this account request." }));
  }

  if (nextStatus === APPROVAL_STATUS.APPROVED) {
    const { error: approveError } = await adminSupabase
      .from(DB_TABLES.PROFILES)
      .update({
        approval_status: APPROVAL_STATUS.APPROVED,
        role: typedTargetProfile.role ?? APP_ROLES.CLINICIAN,
        approved_by: user.id,
        approved_at: new Date().toISOString()
      })
      .eq("id", typedTargetProfile.id);

    if (approveError) {
      console.error("[admin/approvals] Failed to approve profile", {
        actorUserId: user.id,
        targetProfileId: typedTargetProfile.id,
        error: approveError
      });
      redirect(buildActionRoute({ error: "Unable to approve this account right now. Please try again." }));
    }

    const approvalEmailResult = await sendApprovalGrantedNotification({
      userId: typedTargetProfile.id,
      email: typedTargetProfile.email ?? null
    });

    if (!approvalEmailResult.delivered) {
      console.error("[admin/approvals] Approval email delivery failed", {
        actorUserId: user.id,
        targetProfileId: typedTargetProfile.id,
        email: typedTargetProfile.email ?? null,
        notificationError: approvalEmailResult.error
      });
    }

    revalidatePath(APP_ROUTES.ADMIN_APPROVALS);
    revalidatePath(APP_ROUTES.DASHBOARD);
    revalidatePath(APP_ROUTES.ADMIN_USERS);

    if (!approvalEmailResult.delivered) {
      redirect(buildActionRoute({ error: "Account approved, but the approval email could not be sent." }));
    }

    redirect(buildActionRoute({ notice: "Account approved successfully." }));
  }

  const rejectionEmailResult = await sendRejectionNotification({
    userId: typedTargetProfile.id,
    email: typedTargetProfile.email ?? null,
    rejectionReason
  });

  if (!rejectionEmailResult.delivered) {
    console.error("[admin/approvals] Rejection email delivery failed", {
      actorUserId: user.id,
      targetProfileId: typedTargetProfile.id,
      email: typedTargetProfile.email ?? null,
      notificationError: rejectionEmailResult.error
    });

    redirect(buildActionRoute({ error: "Rejection email could not be sent, so the account was not deleted." }));
  }

  const { error: authDeleteError } = await adminSupabase.auth.admin.deleteUser(typedTargetProfile.id);

  if (authDeleteError) {
    console.error("[admin/approvals] Failed to delete rejected auth user", {
      actorUserId: user.id,
      targetProfileId: typedTargetProfile.id,
      error: authDeleteError
    });

    redirect(buildActionRoute({ error: "Account rejection failed while removing auth access." }));
  }

  const { error: profileDeleteError } = await adminSupabase.from(DB_TABLES.PROFILES).delete().eq("id", typedTargetProfile.id);

  if (profileDeleteError) {
    console.error("[admin/approvals] Failed to delete rejected profile row", {
      actorUserId: user.id,
      targetProfileId: typedTargetProfile.id,
      error: profileDeleteError
    });

    redirect(buildActionRoute({ error: "Auth user was deleted, but profile cleanup failed." }));
  }

  revalidatePath(APP_ROUTES.ADMIN_APPROVALS);
  revalidatePath(APP_ROUTES.DASHBOARD);
  revalidatePath(APP_ROUTES.ADMIN_USERS);
  redirect(buildActionRoute({ notice: "Account rejected and removed successfully." }));
}

export async function approveProfileAction(formData: FormData) {
  await updateApprovalStatus(formData, APPROVAL_STATUS.APPROVED);
}

export async function rejectProfileAction(formData: FormData) {
  await updateApprovalStatus(formData, APPROVAL_STATUS.REJECTED);
}
