"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarClock,
  CalendarDays,
  FileText,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Stethoscope,
  User,
  Users,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { http } from "@/lib/api";
import { Avatar } from "@/components/ui/Avatar";
import type { SessionUser } from "@/lib/types";
import { dk } from "../lib/keys";
import { DOCTOR_LOGIN } from "../lib/session";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  match: (pathname: string) => boolean;
}

const OPERATIONS: NavItem[] = [
  {
    href: "/doctor/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    match: (p) => p === "/doctor/dashboard",
  },
  {
    href: "/doctor/appointments",
    label: "Appointments",
    icon: CalendarDays,
    match: (p) => p.startsWith("/doctor/appointments"),
  },
  {
    href: "/doctor/schedule",
    label: "Schedule",
    icon: CalendarClock,
    match: (p) => p.startsWith("/doctor/schedule"),
  },
  {
    href: "/doctor/patients",
    label: "Patients",
    icon: Users,
    match: (p) => p.startsWith("/doctor/patients"),
  },
  {
    href: "/doctor/prescriptions",
    label: "Prescriptions",
    icon: FileText,
    match: (p) => p.startsWith("/doctor/prescriptions"),
  },
  {
    href: "/doctor/chat",
    label: "Messages",
    icon: MessageSquare,
    match: (p) => p.startsWith("/doctor/chat"),
  },
];

const ACCOUNT: NavItem[] = [
  {
    href: "/doctor/profile",
    label: "Profile & fees",
    icon: User,
    match: (p) => p.startsWith("/doctor/profile"),
  },
];

export interface PortalSidebarProps {
  user: SessionUser | undefined;
  open: boolean;
  onClose: () => void;
  pendingRequests: number | undefined;
}

export function PortalSidebar({ user, open, onClose, pendingRequests }: PortalSidebarProps) {
  const pathname = usePathname();
  const queryClient = useQueryClient();

  const signOut = async () => {
    try {
      await http.post<null>("/auth/logout");
    } catch {
      /* the local session is cleared either way */
    }
    queryClient.clear();
    window.location.assign(DOCTOR_LOGIN);
  };

  const doctor = user?.doctor;
  const specialization = doctor?.specialization?.name ?? "Practitioner";

  return (
    <aside className="doc-rail" data-open={open} id="portal-rail" aria-label="Doctor portal">
      <div className="doc-rail-brand">
        <span className="doc-rail-mark" aria-hidden="true">
          <Stethoscope className="h-5 w-5" strokeWidth={2.2} />
        </span>
        <span className="min-w-0">
          <span className="block truncate font-display text-[0.95rem] font-semibold leading-tight text-[var(--rail-text)]">
            MediAI Console
          </span>
          <span className="block font-mono text-[0.6rem] uppercase tracking-[0.2em] text-[var(--rail-muted)]">
            Doctor portal
          </span>
        </span>
      </div>

      <div className="doc-rail-scroll">
        <nav className="doc-nav-group" aria-label="Operations">
          <p className="doc-nav-label">Operations</p>
          <ul className="space-y-0.5">
            {OPERATIONS.map((item) => {
              const active = item.match(pathname);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={onClose}
                    className="doc-nav-link"
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                    {item.href === "/doctor/appointments" && (pendingRequests ?? 0) > 0 ? (
                      <span className="doc-nav-count tabular" aria-label={`${pendingRequests} pending requests`}>
                        {pendingRequests}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <nav className="doc-nav-group" aria-label="Account">
          <p className="doc-nav-label">Account</p>
          <ul className="space-y-0.5">
            {ACCOUNT.map((item) => {
              const active = item.match(pathname);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={onClose}
                    className="doc-nav-link"
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      <div className="doc-rail-foot">
        <div className="flex items-center gap-2.5">
          <Avatar name={user?.fullName ?? "Doctor"} src={user?.avatarUrl} size="sm" className="border-white/15" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-[var(--rail-text)]">
              {user?.fullName ?? "—"}
            </p>
            <p className="truncate font-mono text-[0.62rem] uppercase tracking-[0.14em] text-[var(--rail-muted)]">
              {specialization}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          className="doc-nav-link mt-2.5"
          aria-label="Sign out of the doctor portal"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign out
        </button>
        <p className="mt-2 truncate px-1 font-mono text-[0.6rem] text-[var(--rail-muted)]">
          {user?.email}
        </p>
      </div>
    </aside>
  );
}
