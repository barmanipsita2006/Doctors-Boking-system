"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BrainCircuit,
  CalendarDays,
  LayoutDashboard,
  Library,
  ScrollText,
  Settings,
  Star,
  Stethoscope,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const SECTIONS: Array<{ label: string; items: NavItem[] }> = [
  {
    label: "Overview",
    items: [{ href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Operations",
    items: [
      { href: "/admin/doctors", label: "Doctors", icon: Stethoscope },
      { href: "/admin/patients", label: "Patients", icon: Users },
      { href: "/admin/appointments", label: "Appointments", icon: CalendarDays },
    ],
  },
  {
    label: "Trust & money",
    items: [
      { href: "/admin/payments", label: "Payments", icon: Wallet },
      { href: "/admin/reviews", label: "Reviews", icon: Star },
      { href: "/admin/audit", label: "Audit log", icon: ScrollText },
    ],
  },
  {
    label: "Platform",
    items: [
      { href: "/admin/catalog", label: "Catalog", icon: Library },
      { href: "/admin/ai", label: "AI usage", icon: BrainCircuit },
      { href: "/admin/settings", label: "Settings", icon: Settings },
    ],
  },
];

/** Ink sidebar — dark in both themes, off-canvas below `lg`. */
export function Sidebar({
  open,
  onClose,
  isDesktop,
}: {
  open: boolean;
  onClose: () => void;
  isDesktop: boolean;
}) {
  const pathname = usePathname();

  return (
    <aside
      id="ops-nav"
      className={cn("ops-sidebar flex flex-col", open && "is-open")}
      inert={!isDesktop && !open ? true : undefined}
    >
      <div className="flex items-center gap-3 px-5 pb-4 pt-5">
        <span
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--ops-ink-line)] bg-[var(--ops-ink-2)]"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" role="presentation">
            <path
              d="M2 12h4l2-5 3 10 2.5-7 1.8 4H22"
              fill="none"
              stroke="var(--ops-ink-green)"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[0.95rem] font-bold tracking-tight text-[var(--ops-ink-text)]">
            MediAI
          </p>
          <p className="ops-mono uppercase tracking-[0.2em] text-[0.6rem] text-[var(--ops-ink-muted)]">
            Ops console
          </p>
        </div>
        {!isDesktop ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-[var(--ops-ink-muted)] transition-colors hover:bg-[var(--ops-ink-2)] hover:text-[var(--ops-ink-text)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Admin sections">
        {SECTIONS.map((section) => (
          <div key={section.label}>
            <p className="ops-nav-group">{section.label}</p>
            <ul className="space-y-0.5">
              {section.items.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      onClick={!isDesktop ? onClose : undefined}
                      className="ops-nav-link"
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <footer className="border-t border-[var(--ops-ink-line)] px-5 py-3.5">
        <p className="ops-mono uppercase tracking-[0.16em] text-[0.6rem] text-[var(--ops-ink-muted)]">
          Sanjeevani Pulse · admin
        </p>
        <p className="ops-mono mt-1 text-[0.6rem] text-[#6d7f75]">same-origin /api/v1 · cookies</p>
      </footer>
    </aside>
  );
}
