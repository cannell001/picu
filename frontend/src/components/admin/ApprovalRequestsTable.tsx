"use client";

import { useMemo, useState } from "react";

type PendingAccount = {
  id: string;
  full_name: string | null;
  email?: string | null;
  hospital_id: string | null;
  role: string | null;
  created_at: string;
};

type ApprovalRequestsTableProps = {
  pendingAccounts: PendingAccount[];
  approveAction: (formData: FormData) => Promise<void>;
  rejectAction: (formData: FormData) => Promise<void>;
};

export default function ApprovalRequestsTable({ pendingAccounts, approveAction, rejectAction }: ApprovalRequestsTableProps) {
  const [rejectingProfileId, setRejectingProfileId] = useState<string | null>(null);

  const rejectingAccount = useMemo(
    () => pendingAccounts.find((account) => account.id === rejectingProfileId) ?? null,
    [pendingAccounts, rejectingProfileId]
  );

  return (
    <>
      <div className="retrieve-table-wrap" role="region" aria-label="Pending accounts table">
        <table className="retrieve-table approvals-table">
          <thead>
            <tr>
              <th>Full Name</th>
              <th>Email</th>
              <th>Requested Role</th>
              <th>Created</th>
              <th>Hospital ID</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {pendingAccounts.map((profile) => (
              <tr key={profile.id}>
                <td className="retrieve-name-cell">{profile.full_name ?? "Not provided"}</td>
                <td>{profile.email ?? "Email unavailable"}</td>
                <td>{profile.role ?? "clinician"}</td>
                <td>{new Date(profile.created_at).toLocaleDateString()}</td>
                <td>{profile.hospital_id ?? "-"}</td>
                <td>
                  <div className="approvals-actions">
                    <form action={approveAction}>
                      <input type="hidden" name="profileId" value={profile.id} />
                      <button className="btn btn-primary retrieve-download-btn" type="submit">
                        Approve
                      </button>
                    </form>

                    <button className="btn btn-ghost approvals-reject-btn" type="button" onClick={() => setRejectingProfileId(profile.id)}>
                      Reject
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {rejectingAccount && (
        <div className="admin-modal-overlay" role="presentation" onClick={() => setRejectingProfileId(null)}>
          <div className="admin-modal-card" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
            <h2>Reject Account Request</h2>
            <p className="muted">
              Provide a reason for rejecting <strong>{rejectingAccount.full_name ?? rejectingAccount.email ?? "this account"}</strong>.
            </p>

            <form className="admin-reject-form" action={rejectAction}>
              <input type="hidden" name="profileId" value={rejectingAccount.id} />

              <label className="field" htmlFor="rejection-reason">
                <span>Reason for rejection</span>
                <textarea id="rejection-reason" name="rejectionReason" className="admin-textarea" required minLength={5} />
              </label>

              <div className="admin-modal-actions">
                <button className="btn btn-ghost" type="button" onClick={() => setRejectingProfileId(null)}>
                  Cancel
                </button>
                <button className="btn btn-primary" type="submit">
                  Reject Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
