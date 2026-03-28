export const APP_ROLES = {
  SUPER_ADMIN: "super_admin",
  DEVELOPER: "developer",
  CLINICIAN: "clinician",
} as const;

export type AppRole = (typeof APP_ROLES)[keyof typeof APP_ROLES];
