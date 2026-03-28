import Link from "next/link";
import { redirect } from "next/navigation";
import ApprovalRequestsTable from "@/components/admin/ApprovalRequestsTable";
import { APPROVAL_STATUS } from "@/lib/constants/approval-status";
import { APP_ROLES } from "@/lib/constants/roles";
import { APP_ROUTES } from "@/lib/constants/routes";
import { DB_TABLES } from "@/lib/constants/tables";
import { approveProfileAction, rejectProfileAction } from "@/app/admin/approvals/actions";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getPendingProfilesForApproval } from "@/lib/supabase/db/profiles";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { ProfileRow } from "@/types/supabase";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type PendingProfile = ProfileRow;
type ApprovalGateProfile = Pick<ProfileRow, "role" | "approval_status">;

type AdminApprovalsPageProps = {
  searchParams?: Promise<{
    error?: string;
    notice?: string;
  }>;
};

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
export default async function AdminApprovalsPage({ searchParams }: AdminApprovalsPageProps) {
  const resolvedSearchParams = (await searchParams) ?? {};
  const errorMessage = typeof resolvedSearchParams.error === "string" ? resolvedSearchParams.error : null;
  const noticeMessage = typeof resolvedSearchParams.notice === "string" ? resolvedSearchParams.notice : null;

  const supabase = await getSupabaseServerClient();
  const adminSupabase = getSupabaseAdminClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(APP_ROUTES.LOGIN);
  }

  const { data: currentProfile }: { data: ApprovalGateProfile | null } = await supabase
    .from(DB_TABLES.PROFILES)
    .select("role,approval_status")
    .eq("id", user.id)
    .single();

  console.info("[admin/approvals] request actor", {
    userId: user.id,
    userEmail: user.email ?? null,
    role: currentProfile?.role ?? null,
    approvalStatus: currentProfile?.approval_status ?? null
  });

  const currentProfileApprovalStatus = normalizeApprovalStatus(currentProfile?.approval_status);

  if (!currentProfile) {
    redirect(APP_ROUTES.PENDING_APPROVAL);
  }

  if (currentProfile.role !== APP_ROLES.SUPER_ADMIN || currentProfileApprovalStatus === APPROVAL_STATUS.REJECTED) {
    redirect(APP_ROUTES.ACCESS_DENIED);
  }

  const { data: pendingProfiles, error: pendingProfilesError } = await getPendingProfilesForApproval(adminSupabase);

  if (pendingProfilesError) {
    console.error("[admin/approvals] Failed to load pending approvals", {
      userId: user.id,
      userEmail: user.email ?? null,
      message: pendingProfilesError.message,
      details: pendingProfilesError.details,
      hint: pendingProfilesError.hint,
      code: pendingProfilesError.code,
      expectedProfilesSelectPolicy: "super_admin/developer users can select pending profile rows"
    });
  }

  console.info("[admin/approvals] pending query result", {
    actorUserId: user.id,
    actorEmail: user.email ?? null,
    actorRole: currentProfile.role,
    pendingRowCount: pendingProfiles?.length ?? 0,
    pendingData: pendingProfiles ?? [],
    pendingError: pendingProfilesError
  });

  const pendingAccounts = (pendingProfiles ?? []) as PendingProfile[];

  return (
    <main className="retrieve-page">
      <section className="retrieve-header" aria-labelledby="approvals-page-title">
        <Link href="/dashboard" className="upload-project-link">
          PICU Diagnosis &amp; Analysis
        </Link>
        <h1 id="approvals-page-title" className="upload-page-title">
          Account Approvals
        </h1>
        <p className="muted upload-page-description">Review pending accounts and approve or reject system access.</p>
      </section>

      <section className="retrieve-panel" aria-label="Pending account approvals">
        <div className="retrieve-panel-heading">
          <h2>Pending Accounts</h2>
          <p className="muted">Super admins can approve or reject pending account requests.</p>
          {noticeMessage ? <p className="muted">{noticeMessage}</p> : null}
          {errorMessage ? <p className="retrieve-empty-state">{errorMessage}</p> : null}
        </div>

        {pendingProfilesError ? (
          <p className="retrieve-empty-state">Unable to load pending approvals right now. Please try refreshing.</p>
        ) : pendingAccounts.length === 0 ? (
          <p className="retrieve-empty-state">No pending accounts to review.</p>
        ) : (
          <ApprovalRequestsTable pendingAccounts={pendingAccounts} approveAction={approveProfileAction} rejectAction={rejectProfileAction} />
        )}
      </section>
    </main>
  );
}
