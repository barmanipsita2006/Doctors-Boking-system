"use client";

import Link from "next/link";
import { ArrowRight, CalendarClock, ShieldCheck, Sparkles, Stethoscope } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { Rating } from "@/components/ui/Rating";
import { Skeleton } from "@/components/ui/Skeleton";
import type { DoctorCardDto } from "@/lib/types";
import { formatDateShort, formatTime } from "@/lib/format";

export interface HeroProps {
  /** Soonest-available doctor straight from `GET /doctors?sort=availability`. */
  early: DoctorCardDto | null;
  loading: boolean;
}

/**
 * Hero — eyebrow, headline, copy, CTAs and the "soonest slot" card all carry
 * `data-hero-item` so the landing stagger can choreograph them.
 */
export function Hero({ early, loading }: HeroProps) {
  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 pb-14 pt-12 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:pb-20 lg:pt-20">
        <div className="flex flex-col justify-center">
          <p
            data-hero-item
            className="label-eyebrow inline-flex items-center gap-2"
          >
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
            Verified specialists · IST scheduling
          </p>

          <h1
            id="hero-title"
            data-hero-item
            className="mt-5 font-display text-[2.6rem] font-extrabold leading-[1.03] tracking-tight text-ink sm:text-6xl"
          >
            Find the right doctor.
            <span className="block text-primary-ink">Book a slot that is actually free.</span>
          </h1>

          <p data-hero-item className="mt-5 max-w-xl text-base leading-relaxed text-muted">
            MediAI shows live clinic and video availability, transparent fees and your records in
            one place. Book in seconds, get reminders, and keep every prescription forever.
          </p>

          <div data-hero-item className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link href="/doctors" className={buttonClasses("primary", "lg")}>
              <Stethoscope className="h-4 w-4" aria-hidden="true" />
              Find a doctor
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/assistant" className={buttonClasses("secondary", "lg")}>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Ask the AI assistant
            </Link>
          </div>

          <ul
            data-hero-item
            className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted"
          >
            <li className="inline-flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
              Verified doctors only
            </li>
            <li className="inline-flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
              Real-time slot locks
            </li>
          </ul>
        </div>

        {/* Soonest available consultation — real data, not a mock. */}
        <div data-hero-item className="flex items-center">
          <article className="card w-full p-6 shadow-lift">
            <p className="label-eyebrow">Soonest consultation</p>
            {loading ? (
              <div className="mt-4 space-y-3" aria-hidden="true">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-12 w-12 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-3 w-3/4" />
                  </div>
                </div>
                <Skeleton className="h-11 w-full rounded-lg" />
              </div>
            ) : early ? (
              <>
                <div className="mt-4 flex items-center gap-3.5">
                  <Avatar name={early.fullName} size="lg" />
                  <div className="min-w-0">
                    <h2 className="truncate font-display text-lg font-semibold text-ink">
                      {early.fullName}
                    </h2>
                    <p className="truncate text-sm text-muted">
                      {early.specialization.name} · {early.qualification}
                    </p>
                    <div className="mt-1">
                      <Rating value={early.rating} showValue size="sm" />
                    </div>
                  </div>
                </div>

                <div className="mt-4 rounded-card border border-primary/25 bg-primary-soft px-4 py-3">
                  <p className="label-eyebrow">Next free slot</p>
                  <p className="tabular mt-1 font-display text-xl font-semibold text-primary-ink">
                    {early.nextAvailable
                      ? `${formatDateShort(early.nextAvailable.date)} · ${formatTime(early.nextAvailable.time)}`
                      : "No open slots in the next 14 days"}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <Badge variant="outline">
                    {early.city ?? "Online"}
                  </Badge>
                  <Link
                    href={`/doctors/${early.id}`}
                    className={buttonClasses("primary", "sm")}
                    aria-label={`View ${early.fullName}'s profile and slots`}
                  >
                    See slots
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </>
            ) : (
              <p className="mt-4 text-sm text-muted">
                No doctors are listed yet. Availability appears here as soon as the directory has
                data.
              </p>
            )}
          </article>
        </div>
      </div>
    </section>
  );
}
