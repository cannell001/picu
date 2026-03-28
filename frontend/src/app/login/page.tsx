"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { ensurePendingClinicianProfile } from "@/lib/supabase/db/profiles";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("identifier") ?? "").trim();
    const password = String(formData.get("password") ?? "");

    if (!email || !password) {
      setErrorMessage("Please enter your email and password.");
      return;
    }

    setIsSubmitting(true);

    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });

      if (error) {
        throw error;
      }

      if (data.user) {
        try {
          // Best-effort profile backfill for legacy users.
          // Login itself should not fail if profile creation is blocked by RLS.
          await ensurePendingClinicianProfile(supabase, data.user);
        } catch (profileError) {
          console.warn("Profile sync failed after sign-in", profileError);
        }
      }

      const nextPath = new URLSearchParams(window.location.search).get("next");
      router.push(nextPath || "/dashboard");
    } catch (error) {
      console.error("Supabase sign-in error", error);
      const message = error instanceof Error ? error.message : "Unable to sign in. Please try again.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="page-center">
      <section className="card login-card">
        <p className="eyebrow">PICU Access Portal</p>
        <h1>Sign In</h1>
        <p className="muted">Use your username or email and password.</p>

        <form className="form" onSubmit={handleSubmit}>
          <label className="field">
            <span>Email</span>
            <input className="input" type="email" name="identifier" required autoComplete="email" />
          </label>

          <label className="field">
            <span>Password</span>
            <input className="input" type="password" name="password" required autoComplete="current-password" />
          </label>

          <button className="btn btn-primary" type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Signing in..." : "Log In"}
          </button>

          <Link className="btn btn-ghost" href="/register">
            Create Account
          </Link>
        </form>

        <div className={`message ${errorMessage ? "auth-message-error" : ""}`} role="status" aria-live="polite">
          {errorMessage ?? " "}
        </div>
      </section>
    </main>
  );
}
