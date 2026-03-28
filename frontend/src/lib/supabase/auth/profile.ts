import { APPROVAL_STATUS, type ApprovalStatus } from "@/lib/constants/approval-status";
import { DB_TABLES } from "@/lib/constants/tables";
import type { ProfileRow } from "@/types/supabase";
import { getCurrentUser } from "./session";
import { getSupabaseServerClient } from "../server";

export async function getCurrentProfileRecord(): Promise<ProfileRow | null> {
  const user = await getCurrentUser();

  if (!user) {
    console.warn("[profile] No authenticated user when loading profile");
    return null;
  }

  const supabase = await getSupabaseServerClient();
  const profileResult = await supabase.from(DB_TABLES.PROFILES).select("*").eq("id", user.id).maybeSingle();
  const data = profileResult.data as ProfileRow | null;
  const { error } = profileResult;

  console.info("[profile] Fetching current profile", {
    userId: user.id,
    userEmail: user.email ?? null
  });

  if (error) {
    console.error("[profile] Failed to fetch current profile", {
      userId: user.id,
      userEmail: user.email ?? null,
      error: error.message
    });
    return null;
  }

  if (!data) {
    console.error("[profile] No profile row found for authenticated user", {
      userId: user.id,
      userEmail: user.email ?? null
    });
    return null;
  }

  console.info("[profile] Loaded profile row", {
    profileId: data.id,
    role: data.role,
    approvalStatus: data.approval_status
  });

  return data;
}

export async function getCurrentApprovalStatus(): Promise<ApprovalStatus> {
  const profile = await getCurrentProfileRecord();
  return profile?.approval_status ?? APPROVAL_STATUS.PENDING;
}
