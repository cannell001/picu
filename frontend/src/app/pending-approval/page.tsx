import Link from "next/link";

export default function PendingApprovalPage() {
  return (
    <main className="page-center">
      <section className="card login-card">
        <p className="eyebrow">PICU Access Portal</p>
        <h1>Account Pending Approval</h1>
        <p className="muted">
          Your account is authenticated but still awaiting administrator approval. You will gain dashboard access once
          your profile is approved.
        </p>
        <p className="muted">If access is urgent, please contact your hospital administrator or PICU platform owner.</p>
        <Link className="btn btn-ghost" href="/login">
          Back to Login
        </Link>
      </section>
    </main>
  );
}
