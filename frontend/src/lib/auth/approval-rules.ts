import { APP_ROLES, type AppRole } from "@/lib/constants/roles";

export function canAccessApprovals(role: AppRole | null): boolean {
  return role === APP_ROLES.SUPER_ADMIN;
}

export function canApproveRole(approverRole: AppRole | null, targetRole: AppRole | null): boolean {
  if (approverRole === APP_ROLES.SUPER_ADMIN) {
    return true;
  }

  if (approverRole === APP_ROLES.DEVELOPER) {
    return targetRole === APP_ROLES.CLINICIAN;
  }

  return false;
}
