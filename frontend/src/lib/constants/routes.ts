export const APP_ROUTES = {
  HOME: "/",
  LOGIN: "/login",
  REGISTER: "/register",
  EMAIL_VERIFIED: "/email-verified",
  DASHBOARD: "/dashboard",
  UPLOAD: "/upload",
  UPLOAD_FORMAT_GUIDE: "/upload/format-guide",
  RETRIEVE: "/retrieve",
  HISTORY: "/history",
  ABOUT: "/about",
  ACCOUNT_SETTINGS: "/account-settings",
  PENDING_APPROVAL: "/pending-approval",
  ACCESS_DENIED: "/access-denied",
  ADMIN_APPROVALS: "/admin/approvals",
  ADMIN_USERS: "/admin/users"
} as const;

export const PROTECTED_ROUTE_PREFIXES = [
  APP_ROUTES.DASHBOARD,
  APP_ROUTES.UPLOAD,
  APP_ROUTES.RETRIEVE,
  APP_ROUTES.HISTORY,
  APP_ROUTES.ACCOUNT_SETTINGS,
  "/admin"
] as const;
