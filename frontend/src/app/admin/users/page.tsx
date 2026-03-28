import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { APPROVAL_STATUS } from "@/lib/constants/approval-status";
import { APP_ROUTES } from "@/lib/constants/routes";
import { APP_ROLES } from "@/lib/constants/roles";
import { DB_TABLES } from "@/lib/constants/tables";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { ProfileRow } from "@/types/supabase";

export const dynamic = "force-dynamic";

type AccountRow = ProfileRow;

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

async function requireSuperAdmin() {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(APP_ROUTES.LOGIN);
  }

  const { data: profile } = await supabase
    .from(DB_TABLES.PROFILES)
    .select("role,approval_status")
    .eq("id", user.id)
    .single();

  if (!profile) {
    redirect(APP_ROUTES.PENDING_APPROVAL);
  }

  if (profile.role !== APP_ROLES.SUPER_ADMIN) {
    redirect(APP_ROUTES.ACCESS_DENIED);
  }

  if (normalizeApprovalStatus(profile.approval_status) === APPROVAL_STATUS.REJECTED) {
    redirect(APP_ROUTES.ACCESS_DENIED);
  }

  return supabase;
}

async function triggerPasswordResetAction(formData: FormData) {
  "use server";

  const targetEmail = String(formData.get("targetEmail") ?? "").trim();
  if (!targetEmail) {
    return;
  }

  const supabase = await requireSuperAdmin();
  await supabase.auth.resetPasswordForEmail(targetEmail);
  revalidatePath(APP_ROUTES.ADMIN_USERS);
}

async function disableAccessAction(formData: FormData) {
  "use server";

  const profileId = String(formData.get("profileId") ?? "").trim();
  if (!profileId) {
    return;
  }

  const supabase = await requireSuperAdmin();
  await supabase
    .from(DB_TABLES.PROFILES)
    .update({
      approval_status: APPROVAL_STATUS.REJECTED,
      approved_at: new Date().toISOString()
    })
    .eq("id", profileId);

  revalidatePath(APP_ROUTES.ADMIN_USERS);
  revalidatePath(APP_ROUTES.DASHBOARD);
}

export default async function AdminUsersPage() {
  const supabase = await requireSuperAdmin();

  const accountsResult = await supabase.from(DB_TABLES.PROFILES).select("*").order("created_at", { ascending: false });
  const accounts = accountsResult.data as AccountRow[] | null;
  const { error: accountsError } = accountsResult;

  if (accountsError) {
    console.error("[admin/users] Failed to load registered accounts", {
      message: accountsError.message,
      details: accountsError.details,
      hint: accountsError.hint,
      code: accountsError.code,
      expectedProfilesSelectPolicy: "super_admin users can select all profile rows"
    });
  }

  const rows = (accounts ?? []) as AccountRow[];

  return (
    <main className="retrieve-page">
      <section className="retrieve-header" aria-labelledby="users-page-title">
        <Link href="/dashboard" className="upload-project-link">
          PICU Diagnosis &amp; Analysis
        </Link>
        <h1 id="users-page-title" className="upload-page-title">
          User Management
        </h1>
        <p className="muted upload-page-description">
          Manage registered accounts, trigger reset actions, and oversee approval state transitions.
        </p>
      </section>

      <section className="retrieve-panel" aria-label="Registered accounts">
        <div className="retrieve-panel-heading">
          <h2>Registered Accounts</h2>
          <p className="muted">Actions are server-handled. Email change flow remains prepared for secure admin integration.</p>
        </div>

        {accountsError ? (
          <p className="retrieve-empty-state">Unable to load registered accounts right now. Please refresh and try again.</p>
        ) : rows.length === 0 ? (
          <p className="retrieve-empty-state">No registered accounts found.</p>
        ) : (
          <div className="retrieve-table-wrap" role="region" aria-label="Registered accounts table">
            <table className="retrieve-table approvals-table">
              <thead>
                <tr>
                  <th>Full Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Hospital</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((account) => (
                  <tr key={account.id}>
                    <td className="retrieve-name-cell">{account.full_name ?? "Not provided"}</td>
                    <td>{account.email ?? "Email unavailable"}</td>
                    <td>{account.role ?? "clinician"}</td>
                    <td>
                      <span className={`status-chip ${account.approval_status.replace(/\s+/g, "-")}`}>{account.approval_status}</span>
                    </td>
                    <td>{account.hospital_id ?? "-"}</td>
                    <td>
                      <div className="approvals-actions">
                        <form action={triggerPasswordResetAction}>
                          <input type="hidden" name="targetEmail" value={account.email ?? ""} />
                          <button className="btn btn-primary retrieve-download-btn" type="submit" disabled={!account.email}>
                            Reset Password
                          </button>
                        </form>

                        <button className="btn btn-ghost approvals-reject-btn" type="button" disabled>
                          Change Email (Soon)
                        </button>

                        <form action={disableAccessAction}>
                          <input type="hidden" name="profileId" value={account.id} />
                          <button className="btn btn-ghost approvals-reject-btn" type="submit">
                            Disable Access
                          </button>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
