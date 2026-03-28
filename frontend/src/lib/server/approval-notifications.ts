import "server-only";

type PendingApprovalNotification = {
  userId: string;
  email: string;
  requestedRole: string;
  hospital: string | null;
};

// Future server-only integration point.
// Recommended usage:
// 1) Supabase DB trigger on new profile (approval_status = pending)
// 2) call Supabase Edge Function or secure webhook
// 3) deliver approval request email to super admin inbox
export async function notifySuperAdminOfPendingApproval(payload: PendingApprovalNotification) {
  void payload;

  // TODO: Implement secure notification call using server-side secret env vars only.
  // Example envs:
  // - APPROVAL_NOTIFICATION_WEBHOOK_URL
  // - APPROVAL_NOTIFICATION_WEBHOOK_SECRET
  return { queued: false };
}
