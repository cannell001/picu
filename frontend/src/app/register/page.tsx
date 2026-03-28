"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { APPROVAL_STATUS } from "@/lib/constants/approval-status";
import { APP_ROLES } from "@/lib/constants/roles";
import { APP_ROUTES } from "@/lib/constants/routes";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

const PASSWORD_RULE = /^(?=.*\d)(?=.*[^A-Za-z0-9]).{12,}$/;
const PASSWORD_ERROR = "Password must be at least 12 characters and include at least 1 number and 1 special character.";
const EXISTING_ACCOUNT_ERROR = "An account with this email already exists. Please sign in instead.";

function isExistingAccountSignUpResponse(data: {
  user: {
    identities?: Array<unknown>;
  } | null;
  session: unknown;
}) {
  if (data.session) {
    return false;
  }

  return Boolean(data.user && (data.user.identities?.length ?? 0) === 0);
}

export default function RegisterPage() {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setErrorMessage(null);
    setSuccessMessage(null);

    const formData = new FormData(formElement);
    const firstName = String(formData.get("firstName") ?? "").trim();
    const lastName = String(formData.get("lastName") ?? "").trim();
    const username = String(formData.get("username") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const phone = String(formData.get("phone") ?? "").trim();
    const hospital = String(formData.get("hospital") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const confirmPassword = String(formData.get("confirmPassword") ?? "");

    if (!PASSWORD_RULE.test(password)) {
      setErrorMessage(PASSWORD_ERROR);
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);

    try {
      const supabase = getSupabaseBrowserClient();
      const fullName = `${firstName} ${lastName}`.trim();
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}${APP_ROUTES.EMAIL_VERIFIED}`,
          data: {
            first_name: firstName,
            last_name: lastName,
            full_name: fullName,
            username,
            phone,
            hospital,
            requested_role: APP_ROLES.CLINICIAN,
            approval_status: APPROVAL_STATUS.PENDING
          }
        }
      });

      if (error) {
        throw error;
      }

      if (isExistingAccountSignUpResponse(data)) {
        setErrorMessage(EXISTING_ACCOUNT_ERROR);
        return;
      }

      if (!data.session) {
        setSuccessMessage("Account created. Please check your email to verify your account before signing in.");
      } else {
        setSuccessMessage("Account created successfully. You can now continue to sign in.");
      }
      formElement.reset();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create account. Please try again.";
      if (message.toLowerCase().includes("error sending confirmation email")) {
        setErrorMessage(
          "We could not send a confirmation email. Please contact the administrator to verify SMTP settings, then try again."
        );
        return;
      }
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="page-center">
      <section className="card register-card">
        <p className="eyebrow">PICU Access Portal</p>
        <h1>Create Account</h1>
        <p className="muted">Complete the basic details below to request clinician access.</p>

        <form className="form" onSubmit={handleSubmit}>
          <div className="row-2">
            <label className="field">
              <span>First Name</span>
              <input className="input" type="text" name="firstName" required />
            </label>

            <label className="field">
              <span>Last Name</span>
              <input className="input" type="text" name="lastName" required />
            </label>
          </div>

          <label className="field">
            <span>Username (optional)</span>
            <input className="input" type="text" name="username" />
          </label>

          <label className="field">
            <span>Email</span>
            <input className="input" type="email" name="email" required autoComplete="email" />
          </label>

          <label className="field">
            <span>Phone Number</span>
            <input className="input" type="tel" name="phone" required />
          </label>

          <label className="field">
            <span>Password</span>
            <input className="input" type="password" name="password" required minLength={12} autoComplete="new-password" />
          </label>

          <label className="field">
            <span>Confirm Password</span>
            <input
              className="input"
              type="password"
              name="confirmPassword"
              required
              minLength={12}
              autoComplete="new-password"
            />
          </label>

          <label className="field">
            <span>Hospital</span>
            <select className="select" name="hospital" defaultValue="" required>
              <option value="" disabled>
                Select hospital
              </option>
              <option value="st-gabriel">St. Gabriel Medical Center</option>
              <option value="mercy-general">Mercy General Hospital</option>
              <option value="harborview">Harborview Children&apos;s Hospital</option>
            </select>
          </label>

          <button className="btn btn-primary" type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Creating Account..." : "Create Account"}
          </button>

          <Link className="btn btn-ghost" href="/login">
            Back to Login
          </Link>
        </form>

        <div
          className={`message ${errorMessage ? "auth-message-error" : ""} ${successMessage ? "auth-message-success" : ""}`}
          role="status"
          aria-live="polite"
        >
          {errorMessage ?? successMessage ?? " "}
        </div>
      </section>
    </main>
  );
}
