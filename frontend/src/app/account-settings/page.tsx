"use client";

import Link from "next/link";
import { useState } from "react";

type SettingsSection = "info" | "security" | "preferences";

export default function AccountSettingsPage() {
  const [activeSection, setActiveSection] = useState<SettingsSection>("info");

  return (
    <main className="account-page">
      <section className="account-header" aria-labelledby="account-page-title">
        <Link href="/dashboard" className="upload-project-link">
          PICU Diagnosis &amp; Analysis
        </Link>
        <h1 id="account-page-title" className="upload-page-title">
          Account Settings
        </h1>
        <p className="muted upload-page-description">
          Manage your profile information, security preferences, and account settings.
        </p>
      </section>

      <section className="account-layout" aria-label="Account settings panel">
        <aside className="account-sidebar" aria-label="Settings categories">
          <button
            className={`account-nav-item ${activeSection === "info" ? "is-active" : ""}`}
            type="button"
            onClick={() => setActiveSection("info")}
          >
            Your Info
          </button>
          <button
            className={`account-nav-item ${activeSection === "security" ? "is-active" : ""}`}
            type="button"
            onClick={() => setActiveSection("security")}
          >
            Security
          </button>
          <button
            className={`account-nav-item ${activeSection === "preferences" ? "is-active" : ""}`}
            type="button"
            onClick={() => setActiveSection("preferences")}
          >
            Preferences
          </button>
        </aside>

        <div className="account-content">
          {activeSection === "info" && (
            <div className="account-section">
              <h2>Your Info</h2>
              <p className="muted">Update your profile and organization details.</p>

              <div className="account-avatar-row">
                <span className="account-avatar-preview" aria-hidden="true">
                  SM
                </span>
                <button className="btn btn-ghost account-avatar-action" type="button">
                  Change Avatar
                </button>
              </div>

              <div className="account-form-grid">
                <label className="field" htmlFor="account-full-name">
                  Full Name
                  <input id="account-full-name" className="account-input" type="text" defaultValue="Dr. Sarah Mitchell" />
                </label>

                <label className="field" htmlFor="account-email">
                  Email
                  <input
                    id="account-email"
                    className="account-input"
                    type="email"
                    defaultValue="sarah.mitchell@hospital.org"
                  />
                </label>

                <label className="field" htmlFor="account-role">
                  Clinician Role
                  <input id="account-role" className="account-input" type="text" defaultValue="PICU Clinician" />
                </label>

                <label className="field" htmlFor="account-organization">
                  Hospital / Organization
                  <input id="account-organization" className="account-input" type="text" defaultValue="City Children's Hospital" />
                </label>
              </div>
            </div>
          )}

          {activeSection === "security" && (
            <div className="account-section">
              <h2>Security</h2>
              <p className="muted">Manage password settings for your account access.</p>

              <div className="account-form-grid single-column">
                <label className="field" htmlFor="account-password">
                  New Password
                  <input id="account-password" className="account-input" type="password" placeholder="Enter new password" />
                </label>

                <label className="field" htmlFor="account-confirm-password">
                  Confirm Password
                  <input
                    id="account-confirm-password"
                    className="account-input"
                    type="password"
                    placeholder="Confirm new password"
                  />
                </label>
              </div>

              <button className="btn btn-primary account-inline-action" type="button">
                Change Password
              </button>
            </div>
          )}

          {activeSection === "preferences" && (
            <div className="account-section">
              <h2>Preferences</h2>
              <p className="muted">Customize how the platform works for your workflow.</p>

              <div className="preferences-grid">
                <label className="preferences-item" htmlFor="notifications-toggle">
                  <span>
                    <strong>Prediction Notifications</strong>
                    <small>Receive alerts when new prediction outputs are available.</small>
                  </span>
                  <input id="notifications-toggle" type="checkbox" defaultChecked />
                </label>

                <div className="preferences-item static">
                  <span>
                    <strong>Theme Preference</strong>
                    <small>Theme is currently controlled from the header toggle.</small>
                  </span>
                  <span className="preferences-pill">Auto from dashboard</span>
                </div>

                <div className="preferences-item static">
                  <span>
                    <strong>Language</strong>
                    <small>Language selection will be available in a future update.</small>
                  </span>
                  <span className="preferences-pill">English</span>
                </div>
              </div>
            </div>
          )}

          <div className="account-actions">
            <button className="btn btn-ghost" type="button">
              Cancel
            </button>
            <button className="btn btn-primary" type="button">
              Save Changes
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
