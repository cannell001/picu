import { NextResponse, type NextRequest } from "next/server";
import { canAccessApprovals } from "@/lib/auth/approval-rules";
import { APPROVAL_STATUS } from "@/lib/constants/approval-status";
import { APP_ROUTES } from "@/lib/constants/routes";
import { APP_ROLES } from "@/lib/constants/roles";
import { DB_TABLES } from "@/lib/constants/tables";
import { isProtectedPath } from "@/lib/auth/protected-routes";
import { createSupabaseMiddlewareClient } from "@/lib/supabase/middleware";
import type { ProfileRow } from "@/types/supabase";

// Auth guard switch:
// - false: refresh session cookies only
// - true: enforce redirects for protected routes
const AUTH_ENFORCEMENT_ENABLED = true;

// Keep false while approval UI and admin actions are still being wired.
// When enabled, pending/rejected profiles are redirected away from protected routes.
const APPROVAL_ENFORCEMENT_ENABLED = true;

type MiddlewareProfile = Pick<ProfileRow, "approval_status" | "role">;

type SupabaseLikeError = {
  message?: string;
  details?: string;
  hint?: string;
  code?: string;
  status?: number;
};

function formatSupabaseError(error: unknown) {
  if (!error || typeof error !== "object") {
    return null;
  }

  const typedError = error as SupabaseLikeError;

  return {
    message: typedError.message ?? null,
    details: typedError.details ?? null,
    hint: typedError.hint ?? null,
    code: typedError.code ?? null,
    status: typedError.status ?? null
  };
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

export async function middleware(request: NextRequest) {
  const { supabase, response } = createSupabaseMiddlewareClient(request);

  // Refresh auth cookies for server/client consistency.
  await supabase.auth.getSession();

  if (AUTH_ENFORCEMENT_ENABLED && isProtectedPath(request.nextUrl.pathname)) {
    const {
      data: { user }
    } = await supabase.auth.getUser();

    if (!user) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = APP_ROUTES.LOGIN;
      loginUrl.searchParams.set("next", request.nextUrl.pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (APPROVAL_ENFORCEMENT_ENABLED) {
      const profileResult = await supabase
        .from(DB_TABLES.PROFILES)
        .select("approval_status,role")
        .eq("id", user.id)
        .maybeSingle();
      const profile = profileResult.data as MiddlewareProfile | null;
      const { error: profileError } = profileResult;

      console.info("[middleware] Approval gate lookup", {
        pathname: request.nextUrl.pathname,
        userId: user.id,
        userEmail: user.email ?? null,
        profile,
        profileError: formatSupabaseError(profileError)
      });

      if (profileError) {
        console.error("[middleware] Profile query failed during approval gate", {
          pathname: request.nextUrl.pathname,
          userId: user.id,
          userEmail: user.email ?? null,
          profileError: formatSupabaseError(profileError)
        });

        // Avoid false redirects when profile lookup fails unexpectedly.
        // Route-level server guards still enforce role and approval checks.
        return response;
      }

      const approvalStatus = normalizeApprovalStatus(profile?.approval_status);
      const isSuperAdmin = isSuperAdminRole(profile?.role);

      if (!isSuperAdmin && approvalStatus === APPROVAL_STATUS.PENDING) {
        const pendingUrl = request.nextUrl.clone();
        pendingUrl.pathname = APP_ROUTES.PENDING_APPROVAL;
        pendingUrl.searchParams.set("status", approvalStatus);
        return NextResponse.redirect(pendingUrl);
      }

      if (!isSuperAdmin && approvalStatus === APPROVAL_STATUS.REJECTED) {
        const deniedUrl = request.nextUrl.clone();
        deniedUrl.pathname = APP_ROUTES.ACCESS_DENIED;
        deniedUrl.searchParams.set("status", approvalStatus);
        return NextResponse.redirect(deniedUrl);
      }

      if (request.nextUrl.pathname.startsWith("/admin/approvals") && !canAccessApprovals(profile?.role ?? null)) {
        const deniedUrl = request.nextUrl.clone();
        deniedUrl.pathname = APP_ROUTES.ACCESS_DENIED;
        return NextResponse.redirect(deniedUrl);
      }

      if (request.nextUrl.pathname.startsWith("/admin/users") && !isSuperAdmin) {
        const deniedUrl = request.nextUrl.clone();
        deniedUrl.pathname = APP_ROUTES.ACCESS_DENIED;
        return NextResponse.redirect(deniedUrl);
      }
    }
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"]
};
