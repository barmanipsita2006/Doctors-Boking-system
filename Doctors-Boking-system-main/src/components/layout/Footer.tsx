import Link from "next/link";
import { HeartPulse, Phone } from "lucide-react";

const COLUMNS: Array<{ title: string; links: Array<{ to: string; label: string }> }> = [
  {
    title: "Care",
    links: [
      { to: "/doctors", label: "Find a doctor" },
      { to: "/doctors?consultationType=VIDEO", label: "Video consults" },
      { to: "/assistant", label: "AI assistant" },
    ],
  },
  {
    title: "Your health",
    links: [
      { to: "/dashboard", label: "Dashboard" },
      { to: "/appointments", label: "Appointments" },
      { to: "/records", label: "Records" },
      { to: "/profile", label: "Profile" },
    ],
  },
  {
    title: "Account",
    links: [
      { to: "/login", label: "Sign in" },
      { to: "/register", label: "Create account" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="mt-16 border-t border-line bg-surface no-print">
      {/* Emergency strip is deliberately loud — it sits above everything else. */}
      <div className="border-b border-accent/25 bg-accent-soft">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <p className="flex items-center gap-2 text-sm font-medium text-accent-ink">
            <Phone className="h-4 w-4" aria-hidden="true" />
            Medical emergency? Stop reading and call
          </p>
          <a
            href="tel:112"
            className="tabular rounded-lg border border-accent/40 bg-surface px-4 py-1.5 font-mono text-sm font-semibold text-accent-ink transition hover:bg-accent hover:text-white"
          >
            112
          </a>
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
              <HeartPulse className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-ink">
              Medi<span className="text-primary-ink">AI</span>
            </span>
          </div>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted">
            Real doctors, real availability, transparent fees. MediAI helps patients across India
            find the right specialist and book clinic or video consultations in seconds.
          </p>
          <p className="mt-4 font-mono text-[0.65rem] uppercase tracking-[0.16em] text-muted">
            Made for India · IST (Asia/Kolkata)
          </p>
        </div>

        {COLUMNS.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className="label-eyebrow">{column.title}</h2>
            <ul className="mt-3 space-y-2">
              {column.links.map((link) => (
                <li key={link.to}>
                  <Link
                    href={link.to}
                    className="text-sm text-muted transition-colors hover:text-primary-ink"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="border-t border-line">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>© {new Date().getFullYear()} MediAI. Health information is educational, not a diagnosis.</p>
          <p className="font-mono uppercase tracking-[0.16em]">Emergency · 112</p>
        </div>
      </div>
    </footer>
  );
}
