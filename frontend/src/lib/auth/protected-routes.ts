import { PROTECTED_ROUTE_PREFIXES } from "@/lib/constants/routes";

export const PROTECTED_ROUTES = PROTECTED_ROUTE_PREFIXES;

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_ROUTES.some((protectedPath) => pathname.startsWith(protectedPath));
}
