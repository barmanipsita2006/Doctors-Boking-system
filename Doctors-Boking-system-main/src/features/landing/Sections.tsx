"use client";

import Link from "next/link";
import { ArrowRight, Bot, CalendarCheck2, FolderLock, PhoneCall } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import type { SpecializationDto } from "@/lib/types";

const STEPS = [
  {
    icon: Bot,
    title: "Describe it once",
    body: "Tell the assistant what you are feeling, or search by speciality, city, fee or language.",
  },
  {
    icon: CalendarCheck2,
    title: "Pick a real slot",
    body: "Availability is read live from each doctor's calendar. The slot locks the moment you confirm.",
  },
  {
    icon: FolderLock,
    title: "Keep the paperwork",
    body: "Prescriptions, lab reports and visit summaries land in your records — yours, not a screenshot's.",
  },
] as const;

export function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-title" className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
      <div data-reveal>
        <p className="label-eyebrow">How it works</p>
        <h2 id="how-title" className="sweep mt-3 max-w-2xl font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Three steps, no phone queues
        </h2>
      </div>

      <ol className="mt-10 grid gap-5 sm:grid-cols-3">
        {STEPS.map((step, index) => {
          const Icon = step.icon;
          return (
            <li key={step.title} data-reveal className="card relative p-6">
              <span className="tabular absolute right-5 top-5 font-mono text-xs text-muted">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-primary-ink">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-display text-lg font-semibold text-ink">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{step.body}</p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function SpecialtiesSection({
  items,
  loading,
  error,
  onRetry,
}: {
  items: SpecializationDto[];
  loading: boolean;
  error: unknown;
  onRetry: () => void;
}) {
  return (
    <section aria-labelledby="specialties-title" className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
      <div data-reveal>
        <p className="label-eyebrow">Browse by speciality</p>
        <h2 id="specialties-title" className="sweep mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Start where it hurts
        </h2>
      </div>

      <div className="mt-9">
        {loading ? (
          <div className="flex flex-wrap gap-3" aria-hidden="true">
            {Array.from({ length: 8 }).map((_, index) => (
              <Skeleton key={index} className="h-11 w-40 rounded-pill" />
            ))}
          </div>
        ) : error ? (
          <ErrorState error={error} onRetry={onRetry} compact />
        ) : items.length === 0 ? (
          <EmptyState
            title="No specialities published yet"
            description="The catalogue is empty — you can still search every doctor directly."
            action={
              <Link href="/doctors" className={buttonClasses("secondary", "sm")}>
                Browse all doctors
              </Link>
            }
          />
        ) : (
          <ul className="flex flex-wrap gap-2.5">
            {items.map((item) => (
              <li key={item.id} data-reveal>
                <Link
                  href={`/doctors?specialization=${encodeURIComponent(item.slug)}`}
                  className="chip group gap-2 px-4 py-2 transition hover:border-primary/50 hover:text-primary-ink"
                >
                  {item.name}
                  <span className="tabular font-mono text-[0.68rem] text-muted group-hover:text-primary-ink">
                    {item.doctorCount}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export function CtaBand({ emergencyNumber }: { emergencyNumber?: string }) {
  return (
    <section aria-labelledby="cta-title" className="mx-auto w-full max-w-6xl px-4 pb-4 sm:px-6">
      <div data-reveal className="overflow-hidden rounded-card border border-primary/25 bg-primary-soft px-6 py-10 text-center sm:px-10">
        <h2 id="cta-title" className="mx-auto max-w-2xl font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          Not sure which specialist you need?
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted">
          Describe your symptoms and MediAI will suggest specialities, doctors and open slots —
          and tell you plainly when you should stop reading and call for help.
        </p>
        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link href="/assistant" className={buttonClasses("primary", "lg")}>
            Ask the AI assistant
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <a
            href={`tel:${emergencyNumber ?? "112"}`}
            className={buttonClasses("danger", "lg")}
          >
            <PhoneCall className="h-4 w-4" aria-hidden="true" />
            Emergency · {emergencyNumber ?? "112"}
          </a>
        </div>
      </div>
    </section>
  );
}
