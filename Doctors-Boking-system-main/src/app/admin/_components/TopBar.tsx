"use client";

import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { AdminBell } from "./AdminBell";
import { UserChip } from "./UserChip";

const TITLES: Array<{ match: RegExp; title: string }> = [
  { match: /^\/admin\/dashboard/, title: "Dashboard" },
  { match: /^\/admin\/doctors/, title: "Doctor verification" },
  { match: /^\/admin\/patients/, title: "Patients" },
  { match: /^\/admin\/appointments/, title: "Appointments" },
  { match: /^\/admin\/payments/, title: "Payments & refunds" },
  { match: /^\/admin\/reviews/, title: "Review moderation" },
  { match: /^\/admin\/catalog/, title: "Catalog" },
  { match: /^\/admin\/settings/, title: "Platform settings" },
  { match: /^\/admin\/audit/, title: "Audit log" },
  { match: /^\/admin\/ai/, title: "AI usage" },
];

/** Console top bar: nav trigger, section label, theme, live bell, user chip. */
export function TopBar({ onOpenNav, navOpen }: { onOpenNav: () => void; navOpen: boolean }) {
  const pathname = usePathname();
  const title = TITLES.find((entry) => entry.match.test(pathname))?.title ?? "Ops console";

  return (
    <header className="ops-topbar flex items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={onOpenNav}
        aria-controls="ops-nav"
        aria-expanded={navOpen}
        aria-label="Open navigation menu"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-ink transition-colors hover:border-primary/40 lg:hidden"
      >
        <Menu className="h-4 w-4" aria-hidden="true" />
      </button>

      <p className="ops-mono min-w-0 flex-1 truncate text-[0.65rem] uppercase tracking-[0.2em] text-muted">
        MediAI ops <span aria-hidden="true">/</span> {title}
      </p>

      <ThemeToggle />
      <AdminBell />
      <UserChip />
    </header>
  );
}
