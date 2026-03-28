import Link from "next/link";

export default function AccessDeniedPage() {
  return (
    <main className="page-center">
      <section className="card login-card">
        <p className="eyebrow">PICU Access Portal</p>
        <h1>Access Not Approved</h1>
        <p className="muted">
          Your account is currently not approved to access this system. Please contact an administrator for
          assistance.
        </p>
        <Link className="btn btn-ghost" href="/login">
          Back to Login
        </Link>
      </section>
    </main>
  );
}
