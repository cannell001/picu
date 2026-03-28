# Frontend Restart (Phase 1)

This folder was rebuilt from scratch to keep rendering stable and easy to debug.

Implemented now:
- `/` simple landing page
- `/login` UI-only login preview page

Intentionally deferred (not implemented yet):
- account creation page
- email verification during signup
- OTP verification during login
- clinician role
- hospital admin role
- hospital selection during signup
- pending approval page
- hospital admin approval/rejection flow
- dashboard page
- admin requests page
- session handling
- protected routes
- Supabase connection
- backend API integration
- email sending
- real validation and uniqueness checks

## Supabase Foundation (Preparation Phase)

This frontend is now prepared for Supabase integration without forcing full auth/database logic yet.

### Added packages
- `@supabase/supabase-js`
- `@supabase/ssr`

### Environment setup
- Added `.env.example` with:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- Updated `.gitignore` to ignore local env files.

### New Supabase utility structure
- `src/lib/supabase/env.ts`: safe env loading and required variable checks.
- `src/lib/supabase/client.ts`: reusable browser client.
- `src/lib/supabase/server.ts`: reusable server client for App Router.
- `src/lib/supabase/middleware.ts`: middleware client + cookie sync.
- `src/lib/supabase/auth/session.ts`: current session/user helpers.
- `src/lib/supabase/auth/actions.ts`: future-ready auth actions (includes sign-out wrapper).
- `src/lib/supabase/auth/guard.ts`: server-side redirect guard helper.
- `src/lib/supabase/db/datasets.ts`: dataset table helpers.
- `src/lib/supabase/db/predictions.ts`: prediction jobs/results helpers.
- `src/lib/supabase/storage/datasets.ts`: storage upload/download helper scaffolding.
- `src/types/supabase.ts`: placeholder database typing scaffold (replace with generated types later).

### Route protection preparation
- Added `src/lib/auth/protected-routes.ts`.
- Added `middleware.ts` with cookie refresh and a disabled auth guard flag.
  - `ENABLE_AUTH_GUARD` is `false` during UI-first phase.

### Suggested next implementation steps
1. Connect `/login` and `/register` forms to Supabase Auth helpers.
2. Create/attach `profiles` table and role metadata (clinician/hospital_admin).
3. Enable auth guard and protect dashboard/workflow routes.
4. Connect `/upload` to Supabase Storage + `datasets` metadata.
5. Connect retrieve/history views to dataset and prediction tables with role-aware filtering.

## Supabase Architecture Refinements (Phase 2)

Additional preparation was added to keep future integrations modular and consistent.

### New architecture files
- `src/lib/supabase/index.ts`
  - Barrel export for common Supabase client/auth helpers.
- `src/lib/constants/roles.ts`
  - Shared role constants and `AppRole` type.
- `src/lib/constants/routes.ts`
  - Shared route constants and protected route prefixes.
- `src/lib/constants/buckets.ts`
  - Shared Storage bucket names (`assay-uploads`, `prediction-outputs`, `avatars`).
- `src/lib/constants/tables.ts`
  - Shared table name constants.
- `src/lib/services/prediction-service.ts`
  - Placeholder service layer for future prediction job orchestration.
- `src/lib/auth/user-context.ts`
  - Placeholder helpers for current user profile/role/hospital context.

### Improvements to existing prep files
- `middleware.ts`
  - Explicit `AUTH_ENFORCEMENT_ENABLED` flag kept `false` for non-breaking transition.
- `src/types/supabase.ts`
  - Added reusable `ProfileRow` and role typing integration via shared `AppRole`.
- `src/lib/supabase/storage/datasets.ts`
  - Uses shared bucket constants and includes avatar upload URL helper scaffold.
- `src/lib/supabase/db/datasets.ts` and `src/lib/supabase/db/predictions.ts`
  - Uses shared table constants and includes concise implementation guidance comments.

### Recommended next steps
1. Connect `/login` and `/register` to Supabase Auth (sign-in/sign-up + session handling).
2. Create `profiles` table migrations and implement role-aware profile loading.
3. Connect avatar/account settings to real profile data and avatar bucket.
4. Connect `/upload` to Storage and persist dataset metadata in `datasets`.

## Approval Workflow Preparation

The project now includes scaffolding for app-level approval (separate from Supabase email verification).

- Role hierarchy constants now include:
  - `super_admin`
  - `developer`
  - `clinician`
- Profile typing now includes:
  - `role`
  - `approval_status` (`pending`, `approved`, `rejected`)
  - `approved_by`, `approved_at`
- Registration metadata now marks new users as pending clinician requests.

### Super admin setup note
- Your existing account should be promoted to `super_admin` in the `profiles` table using a secure SQL migration.
- New non-admin accounts should default to `approval_status = pending` until approved.

### Notification architecture note
- Added server-only notification scaffold in `src/lib/server/approval-notifications.ts`.
- Intended production flow: profile creation trigger (or Edge Function) sends approval request email to super admin.
- Email verification and admin approval remain separate concerns.

### Access gating note
- Middleware includes an `APPROVAL_ENFORCEMENT_ENABLED` flag (currently `true`).
- When enabled, non-approved users are redirected to `/pending-approval`.

## Custom Approval System (Current Behavior)

Email verification and app-level approval are separate checks.

### Roles
- `super_admin`
- `developer`
- `clinician`

### Approval statuses
- `pending`
- `approved`
- `rejected`

### Current routing behavior
- Unauthenticated users trying protected routes are redirected to `/login`.
- Authenticated users with `approval_status = pending` are redirected to `/pending-approval`.
- Authenticated users with `approval_status = rejected` are redirected to `/access-denied`.
- Only `approved` users can access protected app pages.

### Protected pages
- `/dashboard`
- `/upload`
- `/retrieve`
- `/history`
- `/account-settings`
- `/admin/*`

### Admin approvals
- Review page: `/admin/approvals`
- Access:
  - `super_admin`: can review approvals
  - `developer`: can review approvals
  - `clinician`: blocked
- Approval action direction:
  - `super_admin` can approve/reject all pending roles
  - `developer` can approve/reject clinician accounts

### Super admin dashboard experience
- `/dashboard` now renders role-aware content:
  - `super_admin`: admin-focused overview (account metrics, requests, management shortcuts, activity panel)
  - non-super-admin users: existing clinician workflow dashboard
- Super admin tools:
  - `/admin/approvals` for pending requests
  - `/admin/users` for account management actions

### Rejection reason flow
- Reject action on `/admin/approvals` requires a modal reason input before submission.
- Rejection reason is prepared for storage as `rejection_reason` when available.
- If the DB column is not yet present, updates gracefully fall back without breaking approval state changes.

### Account management scaffolding
- `/admin/users` includes server-side actions for:
  - triggering password reset emails
  - disabling account access (sets approval status to rejected)
  - future-ready email change action placeholder

### Profile defaults for new accounts
- Registration requests are created as clinician requests with pending approval metadata.
- On first successful sign-in, the app attempts to ensure a profile row exists with:
  - role: `clinician`
  - approval_status: `pending`

### Approval action handling
- Approval updates are handled on the server in `src/app/admin/approvals/page.tsx` server actions.
- Notification hooks are prepared in:
  - `src/lib/services/approval-notification-service.ts`
  - (future) connect these hooks to provider/Edge Function delivery.

### Next recommended implementation step
1. Add DB migration/policies to guarantee profile auto-creation on signup.
2. Promote your existing account to `super_admin` in `profiles`.
3. Add real notification delivery for pending/approved/rejected events.
4. Add dedicated admin/developer onboarding flow for developer account requests.
5. Add a migration to ensure `profiles.rejection_reason` exists for auditability.

## Auth Review Notes (Current)

### What was verified
- Supabase env access is centralized in `src/lib/supabase/env.ts` and uses:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- Client components use browser-safe imports (`src/lib/supabase/client.ts`) only.
- Server-only helpers (`server.ts`, `next/headers`) are not re-exported in the client barrel.
- Login uses real `signInWithPassword` and no longer has fake dashboard bypass behavior.
- Register uses real `signUp`, password strength checks, and confirm-password validation.
- Protected-route middleware enforcement is active for dashboard workflow routes.

### Signup verification behavior
- Registration does not redirect to dashboard.
- If sign-up returns no session (email verification flow), UI shows verification guidance.
- Email verification and app-level approval are separate concerns.

### SMTP / confirmation email troubleshooting (dashboard-side checks)
If users see `Error sending confirmation email`, check Supabase dashboard configuration:
1. Auth > Email provider enabled and configured.
2. SMTP host/port/encryption values are valid for your provider.
3. SMTP username format is correct (for Gmail, full address is typically required).
4. SMTP password is an app password when provider requires it (for Gmail: Google App Password).
5. Sender email/domain is accepted by provider.
6. Provider quota/rate limits are not exceeded.

### Next recommended implementation step
1. Add database migration for `profiles` with `role` and `approval_status` defaults.
2. Promote existing owner account to `super_admin` in `profiles`.
3. Add secure server-side trigger/Edge Function to notify super admin on pending signups.
4. Enable approval enforcement once admin approval actions are implemented.
