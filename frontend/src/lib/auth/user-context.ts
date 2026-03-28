import { APPROVAL_STATUS, type ApprovalStatus } from "@/lib/constants/approval-status";
import type { AppRole } from "@/lib/constants/roles";
import { getCurrentUser } from "@/lib/supabase/auth/session";
import { getCurrentProfileRecord } from "@/lib/supabase/auth/profile";
import type { ProfileRow } from "@/types/supabase";

export type UserContext = {
  userId: string;
  role: AppRole | null;
  approvalStatus: ApprovalStatus;
  hospitalId: string | null;
  profile: ProfileRow | null;
};

export async function getCurrentProfile(): Promise<ProfileRow | null> {
  return getCurrentProfileRecord();
}

export async function getCurrentUserRole(): Promise<AppRole | null> {
  const profile = await getCurrentProfile();
  return profile?.role ?? null;
}

export async function getCurrentHospitalId(): Promise<string | null> {
  const profile = await getCurrentProfile();
  return profile?.hospital_id ?? null;
}

export async function getCurrentApprovalStatus(): Promise<ApprovalStatus> {
  const profile = await getCurrentProfile();
  return profile?.approval_status ?? APPROVAL_STATUS.PENDING;
}

export async function getUserContext(): Promise<UserContext | null> {
  const user = await getCurrentUser();

  if (!user) {
    return null;
  }

  const profile = await getCurrentProfile();

  return {
    userId: user.id,
    role: profile?.role ?? null,
    approvalStatus: profile?.approval_status ?? APPROVAL_STATUS.PENDING,
    hospitalId: profile?.hospital_id ?? null,
    profile
  };
}
