import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/auth/session";

export async function requireUserOrRedirect(nextPath?: string) {
  const user = await getCurrentUser();

  if (!user) {
    const target = nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login";
    redirect(target);
  }

  return user;
}

// Future: add role-aware guards for clinician/admin paths.
