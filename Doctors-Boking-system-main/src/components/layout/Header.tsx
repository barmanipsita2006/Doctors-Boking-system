"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarCheck2,
  FileText,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  Sparkles,
  Stethoscope,
  User,
  X,
} from "lucide-react";
import { buttonClasses } from "../ui/Button";
import { ThemeToggle } from "./ThemeToggle";
import { NotificationBell } from "../../features/notifications/NotificationBell";
import { useAuth } from "../../features/auth/AuthProvider";
import { cn } from "../../lib/cn";

const PUBLIC_LINKS: Array<{ to: string; label: string; auth?: boolean }> = [
  { to: "/doctors", label: "Find a doctor" },
  { to: "/#how-it-works", label: "How it works" },
  { to: "/assistant", label: "AI assistant", auth: true },
];

const AUTH_LINKS: Array<{ to: string; label: string; icon: typeof User }> = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/appointments", label: "Appointments", icon: CalendarCheck2 },
  { to: "/records", label: "Records", icon: FileText },
  { to: "/assistant", label: "Assistant", icon: Sparkles },
  { to: "/profile", label: "Profile", icon: User },
];

/** `/doctors/abc` counts as an active match for `/doctors` but not for `/doctor`. */
function isActivePath(pathname: string, to: string): boolean {
  if (to.startsWith("/#")) return false;
  if (to === "/") return pathname === "/";
  return pathname === to || pathname.startsWith(`${to}/`);
}

export function Header() {
  const { user, status, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => setMenuOpen(false), [pathname]);

  const authenticated = status === "authenticated";

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    router.push("/");
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-md no-print">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4 sm:px-6">
        <Link href="/" className="group flex items-center gap-2.5" aria-label="MediAI home">
          <span className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
            <HeartPulse className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
            <span className="absolute inset-0 rounded-lg ring-2 ring-primary/25" aria-hidden="true" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-ink">
            Medi<span className="text-primary-ink">AI</span>
          </span>
        </Link>

        <nav aria-label="Primary" className="ml-4 hidden items-center gap-1 lg:flex">
          {PUBLIC_LINKS.filter((link) => !link.auth || authenticated).map((link) => (
            <Link
              key={link.to}
              href={link.to}
              aria-current={isActivePath(pathname, link.to) ? "page" : undefined}
              className={cn(
                "rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                isActivePath(pathname, link.to)
                  ? "text-primary-ink"
                  : "text-muted hover:text-ink"
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle className="hidden sm:inline-flex" />
          {authenticated ? <NotificationBell /> : null}

          {authenticated ? (
            <div className="hidden items-center gap-2 sm:flex">
              <Link href="/doctors" className={buttonClasses("secondary", "sm")}>
                Book now
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className={buttonClasses("ghost", "sm")}
                title={`Sign out ${user?.email ?? ""}`}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign out
              </button>
            </div>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Link href="/login" className={buttonClasses("ghost", "sm")}>
                Sign in
              </Link>
              <Link href="/register" className={buttonClasses("primary", "sm")}>
                Create account
              </Link>
            </div>
          )}

          <button
            type="button"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-ink lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen((value) => !value)}
          >
            {menuOpen ? (
              <X className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
            ) : (
              <Menu className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      <div
        id="mobile-menu"
        hidden={!menuOpen}
        className="border-t border-line bg-bg px-4 py-4 lg:hidden animate-slide-up"
      >
        <nav aria-label="Mobile" className="flex flex-col gap-1">
          {authenticated
            ? AUTH_LINKS.map((link) => {
                const Icon = link.icon;
                return (
                  <Link
                    key={link.to}
                    href={link.to}
                    aria-current={isActivePath(pathname, link.to) ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                      isActivePath(pathname, link.to)
                        ? "bg-primary-soft text-primary-ink"
                        : "text-ink hover:bg-surface-2"
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {link.label}
                  </Link>
                );
              })
            : null}
          {PUBLIC_LINKS.filter((link) => !link.auth || authenticated).map((link) => (
            <Link
              key={link.to}
              href={link.to}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-ink hover:bg-surface-2"
            >
              <Stethoscope className="h-4 w-4" aria-hidden="true" />
              {link.label}
            </Link>
          ))}

          <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3">
            <ThemeToggle />
            {authenticated ? (
              <button type="button" onClick={handleLogout} className={buttonClasses("secondary", "sm")}>
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign out
              </button>
            ) : (
              <div className="flex gap-2">
                <Link href="/login" className={buttonClasses("secondary", "sm")}>
                  Sign in
                </Link>
                <Link href="/register" className={buttonClasses("primary", "sm")}>
                  Register
                </Link>
              </div>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
