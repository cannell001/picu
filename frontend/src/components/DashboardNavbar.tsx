"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { AppRole } from "@/lib/constants/roles";

const THEME_STORAGE_KEY = "picu-theme";

type ThemeMode = "light" | "dark";

type DashboardNavbarProps = {
  canManageApprovals?: boolean;
  canManageUsers?: boolean;
  userDisplayName?: string;
  userEmail?: string | null;
  userRole?: AppRole | null;
};

function getInitials(name: string) {
  const chunks = name
    .split(/\s+/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  if (chunks.length === 0) {
    return "U";
  }

  const [first, second] = chunks;
  const firstInitial = first?.[0] ?? "";
  const secondInitial = second?.[0] ?? "";
  const initials = `${firstInitial}${secondInitial}`.toUpperCase();

  return initials || "U";
}

function formatRole(role: AppRole | null | undefined) {
  if (!role) {
    return "Role unavailable";
  }

  return role.replace(/_/g, " ");
}

export default function DashboardNavbar({
  canManageApprovals = false,
  canManageUsers = false,
  userDisplayName = "PICU user",
  userEmail = null,
  userRole = null
}: DashboardNavbarProps) {
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [isReady, setIsReady] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const userInitials = getInitials(userDisplayName);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    const nextTheme: ThemeMode = savedTheme === "dark" ? "dark" : "light";

    setTheme(nextTheme);
    document.documentElement.setAttribute("data-theme", nextTheme);
    setIsReady(true);
  }, []);

  useEffect(() => {
    if (!isReady) {
      return;
    }

    document.documentElement.setAttribute("data-theme", theme);
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme, isReady]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (!menuRef.current) {
        return;
      }

      if (!menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  function toggleTheme() {
    setTheme((currentTheme) => (currentTheme === "light" ? "dark" : "light"));
  }

  return (
    <header className="dashboard-nav" aria-label="Dashboard navigation bar">
      <p className="dashboard-brand">PICU Diagnosis &amp; Analysis</p>

      <div className="dashboard-controls" aria-label="User controls">
        <button
          className="theme-toggle"
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          aria-pressed={theme === "dark"}
        >
          {theme === "light" ? "Dark mode" : "Light mode"}
        </button>

        <div className="avatar-menu" ref={menuRef}>
          <button
            className="avatar-button"
            type="button"
            aria-label="Open account menu"
            aria-haspopup="menu"
            aria-expanded={isMenuOpen}
            onClick={() => setIsMenuOpen((currentState) => !currentState)}
          >
            {userInitials}
          </button>

          {isMenuOpen && (
            <div className="avatar-dropdown" role="menu" aria-label="Account menu">
              <div className="avatar-user-panel">
                <span className="avatar-user-icon" aria-hidden="true">
                  {userInitials}
                </span>
                <div className="avatar-user-meta">
                  <p>{userDisplayName}</p>
                  <span>{userEmail ?? formatRole(userRole)}</span>
                </div>
              </div>

              <div className="avatar-menu-section">
                <Link href="/account-settings" className="avatar-menu-item" role="menuitem" onClick={() => setIsMenuOpen(false)}>
                  Account Settings
                </Link>
                {canManageApprovals && (
                  <Link href="/admin/approvals" className="avatar-menu-item" role="menuitem" onClick={() => setIsMenuOpen(false)}>
                    Review Approvals
                  </Link>
                )}
                {canManageUsers && (
                  <Link href="/admin/users" className="avatar-menu-item" role="menuitem" onClick={() => setIsMenuOpen(false)}>
                    Manage Profiles
                  </Link>
                )}
                {!canManageUsers && (
                  <button className="avatar-menu-item" type="button" role="menuitem" disabled>
                    Manage Profiles (Coming soon)
                  </button>
                )}
              </div>

              <div className="avatar-menu-section avatar-menu-section-signout">
                <Link href="/login" className="avatar-menu-item sign-out" role="menuitem" onClick={() => setIsMenuOpen(false)}>
                  Sign Out
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
