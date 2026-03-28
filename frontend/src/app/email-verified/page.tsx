import Link from "next/link";
import { APP_ROUTES } from "@/lib/constants/routes";

export default function EmailVerifiedPage() {
  return (
    <main className="page-center">
      <section className="card login-card">
        <p className="eyebrow">PICU Access Portal</p>
        <h1>Email Verified</h1>
        <p className="muted">Your email has been verified successfully. You can close this page and return to the application.</p>
        <Link className="btn btn-ghost" href={APP_ROUTES.LOGIN}>
          Back to Login
        </Link>
      </section>
    </main>
  );
}
