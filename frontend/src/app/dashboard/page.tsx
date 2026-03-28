import Link from "next/link";
import { redirect } from "next/navigation";
import ActionCard from "@/components/ActionCard";
import DashboardNavbar from "@/components/DashboardNavbar";
import { APP_ROLES } from "@/lib/constants/roles";
import { APP_ROUTES } from "@/lib/constants/routes";
import { DB_TABLES } from "@/lib/constants/tables";
import { APPROVAL_STATUS } from "@/lib/constants/approval-status";
import { canAccessApprovals } from "@/lib/auth/approval-rules";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getPendingProfilesCount } from "@/lib/supabase/db/profiles";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { ProfileRow } from "@/types/supabase";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const clinicianDashboardActions = [
  {
    title: "Upload & Predict",
    description: "Upload patient data and preview model-ready prediction workflows.",
    href: "/upload",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 16V6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M8.5 9.5L12 6l3.5 3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M5 18.5h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    )
  },
  {
    title: "Retrieve Data",
    description: "Review and access existing records from previously captured patient files.",
    href: "/retrieve",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <ellipse cx="12" cy="6.2" rx="6.5" ry="2.7" stroke="currentColor" strokeWidth="1.6" />
        <path d="M5.5 6.2v5.6c0 1.5 2.9 2.7 6.5 2.7s6.5-1.2 6.5-2.7V6.2" stroke="currentColor" strokeWidth="1.6" />
        <path d="M5.5 11.8v5.8c0 1.5 2.9 2.7 6.5 2.7s6.5-1.2 6.5-2.7v-5.8" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    )
  },
  {
    title: "History Record",
    description: "Track prior activity and revisit diagnosis sessions from your timeline.",
    href: "/history",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="7.5" stroke="currentColor" strokeWidth="1.8" />
        <path d="M12 8.5V12l2.7 1.9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M8.2 4.8H5.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    )
  },
  {
    title: "About Us",
    description: "See the mission and clinical context behind the PICU analysis platform.",
    href: "/about",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.8" />
        <path d="M12 10v5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="12" cy="7.3" r="1" fill="currentColor" />
      </svg>
    )
  }
];

type DashboardProfile = Pick<ProfileRow, "id" | "full_name" | "hospital_id" | "role" | "approval_status" | "created_at" | "email">;

const DASHBOARD_PROFILE_SELECT = "id,full_name,hospital_id,role,approval_status,created_at,email";

type SupabaseLikeError = {
  message?: string;
  details?: string;
  hint?: string;
  code?: string;
  name?: string;
  status?: number;
};

type ProfileLookupDiagnostics = {
  userProfileRowCount: number;
  adminProfileRowCount: number;
  adminEmailMatchRowCount: number;
  profileResolvedViaAdminFallback: boolean;
  profileRecoveredByIdRepair: boolean;
  profileCreatedByAutoRepair: boolean;
};

function formatSupabaseError(error: unknown) {
  if (!error || typeof error !== "object") {
    return null;
  }

  const typedError = error as SupabaseLikeError;

  return {
    name: typedError.name ?? null,
    message: typedError.message ?? null,
    details: typedError.details ?? null,
    hint: typedError.hint ?? null,
    code: typedError.code ?? null,
    status: typedError.status ?? null
  };
}

function classifyProfileLookupFailure(error: unknown, profile: DashboardProfile | null, diagnostics: ProfileLookupDiagnostics) {
  if (diagnostics.profileCreatedByAutoRepair) {
    return "profile_missing_row_auto_created";
  }

  if (diagnostics.profileRecoveredByIdRepair) {
    return "profile_id_mismatch_repaired";
  }

  if (!profile && diagnostics.adminEmailMatchRowCount > 0 && diagnostics.userProfileRowCount === 0 && diagnostics.adminProfileRowCount === 0) {
    return "profile_id_mismatch_detected";
  }

  if (!profile && diagnostics.adminProfileRowCount > 0 && diagnostics.userProfileRowCount === 0) {
    return "likely_rls_select_block";
  }

  if (error && typeof error === "object") {
    const typedError = error as SupabaseLikeError;
    const message = `${typedError.message ?? ""} ${typedError.details ?? ""}`.toLowerCase();

    if (message.includes("permission") || message.includes("row-level security") || message.includes("rls")) {
      return "permission_or_rls_error";
    }

    return "unexpected_query_failure";
  }

  if (!profile) {
    return "no_profile_row";
  }

  return "unknown";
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

function isSuperAdminRole(role: string | null | undefined) {
  return role?.toLowerCase().trim() === APP_ROLES.SUPER_ADMIN;
}

function getDisplayName(profile: DashboardProfile | null, fallbackEmail: string | null) {
  return profile?.full_name?.trim() || fallbackEmail || "PICU user";
}

export default async function DashboardPage() {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
    error: userError
  } = await supabase.auth.getUser();

  console.info("[dashboard] Authenticated user lookup", {
    user: user
      ? {
          id: user.id,
          email: user.email ?? null,
          role: user.role ?? null,
          aud: user.aud ?? null
        }
      : null,
    authError: formatSupabaseError(userError)
  });

  if (userError || !user) {
    console.error("[dashboard] Unable to resolve authenticated user", {
      error: userError?.message ?? null
    });

    return (
      <main className="dashboard-page">
        <section className="dashboard-content" aria-labelledby="dashboard-error-heading">
          <div className="dashboard-greeting" id="dashboard-error-heading">
            <h1 className="dashboard-heading">Unable to load dashboard</h1>
            <p className="muted">We could not validate your session. Please sign in again.</p>
          </div>
        </section>
      </main>
    );
  }

  const profileResult = await supabase
    .from(DB_TABLES.PROFILES)
    .select(DASHBOARD_PROFILE_SELECT, { count: "exact" })
    .eq("id", user.id)
    .limit(2);
  const userProfileRows = (profileResult.data as DashboardProfile[] | null) ?? [];
  const userProfileRowCount = profileResult.count ?? userProfileRows.length;
  let profileError: unknown = profileResult.error;
  let profileData: DashboardProfile | null = userProfileRows[0] ?? null;
  let profile: DashboardProfile | null = profileData;
  let adminProfileRowCount = 0;
  let adminEmailMatchRowCount = 0;
  let profileResolvedViaAdminFallback = false;
  let profileRecoveredByIdRepair = false;
  let profileCreatedByAutoRepair = false;

  if (!profileError && userProfileRowCount > 1) {
    profileError = {
      message: "Multiple profiles rows matched authenticated user id",
      details: `expected one row, received ${userProfileRowCount}`,
      code: "PROFILE_DUPLICATE_ROWS"
    };
    profile = null;
    profileData = null;
  }

  if ((profileError || !profile) && user.id) {
    const adminFallbackClient = getSupabaseAdminClient();
    const adminFallbackResult = await adminFallbackClient
      .from(DB_TABLES.PROFILES)
      .select(DASHBOARD_PROFILE_SELECT, { count: "exact" })
      .eq("id", user.id)
      .limit(2);
    const adminRows = (adminFallbackResult.data as DashboardProfile[] | null) ?? [];
    adminProfileRowCount = adminFallbackResult.count ?? adminRows.length;

    if (!adminFallbackResult.error && adminProfileRowCount > 1) {
      profileError = {
        message: "Multiple profiles rows matched authenticated user id via admin fallback",
        details: `expected one row, received ${adminProfileRowCount}`,
        code: "PROFILE_DUPLICATE_ROWS_ADMIN"
      };
      profile = null;
      profileData = null;
    } else if (!adminFallbackResult.error && adminRows[0]) {
      profileData = adminRows[0];
      profileError = null;
      profile = profileData;
      profileResolvedViaAdminFallback = true;
    }

    if (!profile && !profileError && user.email) {
      const adminEmailResult = await adminFallbackClient
        .from(DB_TABLES.PROFILES)
        .select(DASHBOARD_PROFILE_SELECT, { count: "exact" })
        .eq("email", user.email)
        .limit(2);
      const emailRows = (adminEmailResult.data as DashboardProfile[] | null) ?? [];
      adminEmailMatchRowCount = adminEmailResult.count ?? emailRows.length;

      if (adminEmailResult.error) {
        profileError = adminEmailResult.error;
      }

      const candidateRow = emailRows[0] ?? null;
      const canRepairIdMismatch = !adminEmailResult.error && adminEmailMatchRowCount === 1 && candidateRow && candidateRow.id !== user.id;

      if (canRepairIdMismatch) {
        const repairResult = await adminFallbackClient
          .from(DB_TABLES.PROFILES)
          .update({ id: user.id })
          .eq("id", candidateRow.id)
          .eq("email", user.email)
          .select(DASHBOARD_PROFILE_SELECT)
          .maybeSingle();

        if (!repairResult.error && repairResult.data) {
          profileData = repairResult.data as DashboardProfile;
          profile = profileData;
          profileRecoveredByIdRepair = true;
          profileResolvedViaAdminFallback = true;
        } else if (repairResult.error) {
          profileError = repairResult.error;
        }
      }

      if (!profile && !profileError) {
        const metadataFullName = typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name.trim() : "";
        const metadataName = typeof user.user_metadata?.name === "string" ? user.user_metadata.name.trim() : "";
        const fallbackFullName = metadataFullName || metadataName || null;

        const createResult = await adminFallbackClient
          .from(DB_TABLES.PROFILES)
          .insert({
            id: user.id,
            email: user.email ?? null,
            hospital_id: null,
            full_name: fallbackFullName,
            role: APP_ROLES.CLINICIAN,
            approval_status: APPROVAL_STATUS.PENDING
          })
          .select(DASHBOARD_PROFILE_SELECT)
          .maybeSingle();

        if (!createResult.error && createResult.data) {
          profileData = createResult.data as DashboardProfile;
          profile = profileData;
          profileCreatedByAutoRepair = true;
          profileResolvedViaAdminFallback = true;
        } else if (createResult.error) {
          profileError = createResult.error;
        }
      }
    }
  }

  console.info("[dashboard] Auth/session context", {
    userId: user.id,
    userEmail: user.email ?? null
  });

  console.info("[dashboard] Profile query response", {
    userId: user.id,
    userEmail: user.email ?? null,
    profileData,
    profileError: formatSupabaseError(profileError),
    profileIsNull: profile === null,
    userProfileRowCount,
    adminProfileRowCount,
    adminEmailMatchRowCount,
    profileResolvedViaAdminFallback,
    profileRecoveredByIdRepair,
    profileCreatedByAutoRepair,
    profileIdMatchesAuthUserId: profile ? profile.id === user.id : null
  });

  if (profileError || !profile) {
    const profileFailureReason = classifyProfileLookupFailure(profileError, profile, {
      userProfileRowCount,
      adminProfileRowCount,
      adminEmailMatchRowCount,
      profileResolvedViaAdminFallback,
      profileRecoveredByIdRepair,
      profileCreatedByAutoRepair
    });

    console.error("[dashboard] Profile lookup failed", {
      userId: user.id,
      userEmail: user.email ?? null,
      profileFailureReason,
      profileError: formatSupabaseError(profileError),
      userProfileRowCount,
      adminProfileRowCount,
      adminEmailMatchRowCount,
      loadedProfile: profile ?? null,
      profileIsNull: profile === null,
      profileIdMatchesAuthUserId: profile ? profile.id === user.id : null,
      profileRecoveredByIdRepair,
      profileCreatedByAutoRepair,
      expectedProfilesSelectPolicy: "authenticated users can select own row where auth.uid() = id"
    });

    return (
      <main className="dashboard-page">
        <DashboardNavbar
          canManageApprovals={false}
          canManageUsers={false}
          userDisplayName={user.email ?? "PICU user"}
          userEmail={user.email ?? null}
          userRole={null}
        />

        <section className="dashboard-content" aria-labelledby="dashboard-error-heading">
          <div className="dashboard-greeting" id="dashboard-error-heading">
            <h1 className="dashboard-heading">Profile data is unavailable</h1>
            <p className="muted">
              We could not load your profile role from the database. Please contact an administrator if this keeps
              happening.
            </p>
          </div>
        </section>
      </main>
    );
  }

  console.info("[dashboard] Loaded profile", {
    profile
  });

  const normalizedApprovalStatus = normalizeApprovalStatus(profile.approval_status);
  const isSuperAdmin = isSuperAdminRole(profile.role);

  if (!isSuperAdmin && normalizedApprovalStatus === APPROVAL_STATUS.PENDING) {
    redirect(APP_ROUTES.PENDING_APPROVAL);
  }

  if (!isSuperAdmin && normalizedApprovalStatus === APPROVAL_STATUS.REJECTED) {
    redirect(APP_ROUTES.ACCESS_DENIED);
  }

  const canManageApprovals = canAccessApprovals(profile?.role ?? null);
  const selectedView = isSuperAdmin ? "super_admin" : "clinician";

  console.info("[dashboard] Dashboard role resolution", {
    loadedRole: profile.role,
    selectedView
  });

  if (!isSuperAdmin) {
    return (
      <main className="dashboard-page">
        <DashboardNavbar
          canManageApprovals={canManageApprovals}
          canManageUsers={isSuperAdmin}
          userDisplayName={getDisplayName(profile, user.email ?? null)}
          userEmail={profile.email ?? user.email ?? null}
          userRole={profile.role}
        />

        <section className="dashboard-content" aria-labelledby="dashboard-greeting">
          <div className="dashboard-greeting" id="dashboard-greeting">
            <h1 className="dashboard-heading">Welcome, {getDisplayName(profile, user.email ?? null)}</h1>
            <p className="muted">Start with one of the core dashboard actions below.</p>
          </div>

          <div className="action-grid" aria-label="Dashboard actions">
            {clinicianDashboardActions.map((action) => (
              <ActionCard key={action.title} title={action.title} description={action.description} icon={action.icon} href={action.href} />
            ))}
          </div>
        </section>
      </main>
    );
  }

  const adminSupabase = getSupabaseAdminClient();
  const allProfilesResult = await adminSupabase.from(DB_TABLES.PROFILES).select("*").order("created_at", { ascending: false });
  const allProfiles = (allProfilesResult.data as DashboardProfile[] | null) ?? [];
  const { error: allProfilesError } = allProfilesResult;

  if (allProfilesError) {
    console.error("[dashboard] Super admin account listing failed", {
      userId: user.id,
      userEmail: user.email ?? null,
      allProfilesError: formatSupabaseError(allProfilesError),
      expectedProfilesSelectPolicy: "super_admin users can select all rows from profiles"
    });
  }

  const profiles = allProfiles;
  const rows = profiles.slice(0, 8);

  const { count: pendingCount, error: pendingCountError } = await getPendingProfilesCount(adminSupabase);

  if (pendingCountError) {
    console.error("[dashboard] Super admin pending count failed", {
      userId: user.id,
      userEmail: user.email ?? null,
      pendingCountError: formatSupabaseError(pendingCountError)
    });
  }

  const approvedCount = profiles.filter((row) => normalizeApprovalStatus(row.approval_status) === APPROVAL_STATUS.APPROVED).length;
  const rejectedCount = profiles.filter((row) => normalizeApprovalStatus(row.approval_status) === APPROVAL_STATUS.REJECTED).length;

  const recentAdminActivity = [
    {
      id: "new-pending-accounts",
      title: `${pendingCount} pending account request(s) awaiting review`,
      detail: "Review account requests in Approvals.",
      type: "pending"
    },
    {
      id: "approved-accounts",
      title: `${approvedCount} approved account(s) currently active`,
      detail: "Includes super admin, developer, and clinician access.",
      type: "approved"
    },
    {
      id: "rejected-accounts",
      title: `${rejectedCount} rejected account(s) currently blocked`,
      detail: "Rejected users are redirected to Access Not Approved.",
      type: "rejected"
    }
  ];

  return (
    <main className="dashboard-page">
      <DashboardNavbar
        canManageApprovals
        canManageUsers
        userDisplayName={getDisplayName(profile, user.email ?? null)}
        userEmail={profile.email ?? user.email ?? null}
        userRole={profile.role}
      />

      <section className="dashboard-content" aria-labelledby="dashboard-greeting">
        <div className="dashboard-greeting" id="dashboard-greeting">
          <h1 className="dashboard-heading">Super Admin Overview</h1>
          <p className="muted">Monitor account lifecycle, manage approvals, and oversee system-wide user access.</p>
        </div>

        <div className="admin-overview-grid" aria-label="System overview metrics">
          <article className="admin-overview-card">
            <span>Total Accounts</span>
            <strong>{allProfiles.length}</strong>
          </article>
          <article className="admin-overview-card">
            <span>Pending Requests</span>
            <strong>{pendingCount}</strong>
          </article>
          <article className="admin-overview-card">
            <span>Approved Users</span>
            <strong>{approvedCount}</strong>
          </article>
          <article className="admin-overview-card">
            <span>Rejected Users</span>
            <strong>{rejectedCount}</strong>
          </article>
        </div>

        <div className="admin-shortcuts-grid" aria-label="Admin shortcuts">
          <Link href={APP_ROUTES.ADMIN_APPROVALS} className="admin-shortcut-card">
            <h2>Approval Requests</h2>
            <p className="muted">Review pending account creation requests and approve or reject access.</p>
          </Link>

          <Link href={APP_ROUTES.ADMIN_USERS} className="admin-shortcut-card">
            <h2>Account Management</h2>
            <p className="muted">View registered users and initiate secure account management actions.</p>
          </Link>

          <article className="admin-shortcut-card">
            <h2>Activity / Logs</h2>
            <p className="muted">Track account events and monitor access lifecycle changes across the system.</p>
          </article>
        </div>

        <section className="retrieve-panel" aria-label="Registered accounts preview">
          <div className="retrieve-panel-heading">
            <h2>Registered Accounts</h2>
            <p className="muted">Latest user profiles across all roles and hospitals.</p>
          </div>

          {rows.length === 0 ? (
            <p className="retrieve-empty-state">No registered accounts available yet.</p>
          ) : (
            <div className="retrieve-table-wrap" role="region" aria-label="Registered accounts table">
              <table className="retrieve-table admin-accounts-table">
                <thead>
                  <tr>
                    <th>Full Name</th>
                    <th>Email</th>
                    <th>Hospital</th>
                    <th>Role</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((account) => (
                    <tr key={account.id}>
                      <td className="retrieve-name-cell">{account.full_name ?? "Not provided"}</td>
                      <td>{account.email ?? "Email unavailable"}</td>
                      <td>{account.hospital_id ?? "-"}</td>
                      <td>{account.role ?? "clinician"}</td>
                      <td>
                        <span className={`status-chip ${account.approval_status}`}>{account.approval_status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="admin-activity-panel" aria-label="Recent admin activity">
          <h2>Recent Admin Activity</h2>
          <ul className="admin-activity-list">
            {recentAdminActivity.map((event) => (
              <li key={event.id} className="admin-activity-item">
                <p>{event.title}</p>
                <span className="muted">{event.detail}</span>
              </li>
            ))}
          </ul>
        </section>
      </section>
    </main>
  );
}
