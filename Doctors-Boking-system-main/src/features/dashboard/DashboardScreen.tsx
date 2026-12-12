"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  CalendarCheck2,
  ClipboardList,
  FileText,
  Pill,
  Sparkles,
  Star,
  Video,
} from "lucide-react";
import { http } from "@/lib/api";
import { qk } from "@/lib/queryKeys";
import { gsap, revealOnScroll, useMotionContext } from "@/lib/motion";
import type { PatientDashboard } from "@/lib/types";
import {
  MODE_LABEL,
  STATUS_LABEL,
  STATUS_TONE,
  formatDate,
  formatTime,
} from "@/lib/format";
import { useAuth } from "@/features/auth/AuthProvider";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { buttonClasses } from "@/components/ui/Button";
import { ReviewModal } from "./ReviewModal";

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function DashboardScreen() {
  const { user } = useAuth();
  const [reviewFor, setReviewFor] = useState<{ id: string; name: string } | null>(null);

  const query = useQuery({
    queryKey: qk.dashboard,
    queryFn: () => http.get<PatientDashboard>("/patients/dashboard"),
  });

  const dashboard = query.data;
  const recentById = useMemo(
    () => new Map((dashboard?.recent ?? []).map((item) => [item.id, item])),
    [dashboard]
  );

  // (11) Dashboard metric cards: rise-in + count-up.
  useMotionContext(() => {
    const reveals = revealOnScroll("[data-dash-reveal]");
    const metrics = gsap.utils.toArray<HTMLElement>("[data-count-to]");
    const counters = metrics.map((element) => {
      const target = Number(element.dataset.countTo ?? "0");
      const state = { value: 0 };
      return gsap.to(state, {
        value: target,
        duration: 1.1,
        ease: "power2.out",
        scrollTrigger: { trigger: element, start: "top 92%", once: true },
        onStart: () => {
          element.textContent = "0";
        },
        onUpdate: () => {
          element.textContent = String(Math.round(state.value));
        },
        onComplete: () => {
          element.textContent = String(target);
        },
      });
    });
    return () => {
      reveals.forEach((tween) => tween.kill());
      counters.forEach((tween) => tween.kill());
    };
  }, [dashboard?.counts.records, dashboard?.counts.prescriptions, dashboard?.counts.pendingReview]);

  if (query.isPending) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-8 sm:px-6" aria-hidden="true">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 sm:grid-cols-3">
          <Skeleton className="h-28 rounded-card" />
          <Skeleton className="h-28 rounded-card" />
          <Skeleton className="h-28 rounded-card" />
        </div>
        <Skeleton className="h-56 rounded-card" />
        <Skeleton className="h-40 rounded-card" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-16 sm:px-6">
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      </div>
    );
  }

  const firstName = user?.fullName?.split(" ")[0] ?? "there";
  const upcoming = dashboard?.upcoming ?? null;
  const recent = dashboard?.recent ?? [];
  const counts = dashboard?.counts ?? { records: 0, prescriptions: 0, pendingReview: 0 };
  const reviewable = dashboard?.reviewable ?? [];

  const metrics = [
    { key: "records", value: counts.records, label: "Medical records", href: "/records", icon: FileText },
    { key: "prescriptions", value: counts.prescriptions, label: "Prescriptions", href: "/appointments", icon: Pill },
    { key: "review", value: counts.pendingReview, label: "Reviews to leave", href: "#reviewable", icon: Star },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:py-12">
      <header data-dash-reveal>
        <p className="label-eyebrow">
          {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          {greeting()}, {firstName}
        </h1>
        <p className="mt-2 text-sm text-muted">
          Here is what is happening with your care on MediAI.
        </p>
      </header>

      <dl className="mt-7 grid gap-4 sm:grid-cols-3">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          const body = (
            <>
              <dt className="flex items-center gap-2 text-sm text-muted">
                <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
                {metric.label}
              </dt>
              <dd
                data-count-to={metric.value}
                className="tabular mt-2 font-display text-4xl font-extrabold tracking-tight text-ink"
              >
                {metric.value}
              </dd>
            </>
          );
          return (
            <div key={metric.key} data-dash-reveal className="card p-5 transition hover:-translate-y-0.5 hover:shadow-lift">
              {metric.href === "#reviewable" ? body : (
                <Link href={metric.href} className="block focus-visible:outline-none">
                  {body}
                </Link>
              )}
            </div>
          );
        })}
      </dl>

      <section data-dash-reveal aria-labelledby="upcoming-title" className="mt-8">
        <div className="flex items-center justify-between gap-3">
          <h2 id="upcoming-title" className="font-display text-xl font-semibold text-ink">
            Upcoming appointment
          </h2>
          <Link href="/appointments" className="text-sm font-medium text-primary-ink hover:underline">
            All appointments
          </Link>
        </div>

        <div className="mt-3">
          {upcoming ? (
            <article className="card overflow-hidden">
              <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
                <div className="flex items-center gap-4">
                  <Avatar name={upcoming.doctor.fullName} src={upcoming.doctor.avatarUrl} size="lg" />
                  <div className="min-w-0">
                    <p className="truncate font-display text-lg font-semibold text-ink">
                      {upcoming.doctor.fullName}
                    </p>
                    <p className="truncate text-sm text-muted">{upcoming.doctor.specialization}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <Badge variant={STATUS_TONE[upcoming.status]}>
                        {STATUS_LABEL[upcoming.status]}
                      </Badge>
                      <Badge variant="outline">{MODE_LABEL[upcoming.mode]}</Badge>
                    </div>
                  </div>
                </div>

                <div className="sm:ml-auto sm:text-right">
                  <p className="label-eyebrow">When</p>
                  <p className="tabular font-display text-lg font-semibold text-ink">
                    {formatDate(upcoming.date)}
                  </p>
                  <p className="tabular text-sm text-muted">
                    {formatTime(upcoming.startTime)} – {formatTime(upcoming.endTime)} IST
                  </p>
                  {upcoming.clinic ? (
                    <p className="mt-1 text-xs text-muted">{upcoming.clinic.name}</p>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-line bg-surface-2 px-5 py-4 sm:px-6">
                <Link href={`/appointments/${upcoming.id}`} className={buttonClasses("primary", "sm")}>
                  View appointment
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                {upcoming.status === "PENDING" ? (
                  <Link href={`/appointments/${upcoming.id}/pay`} className={buttonClasses("secondary", "sm")}>
                    Complete payment
                  </Link>
                ) : null}
                {upcoming.mode === "VIDEO" && upcoming.meetingRoom ? (
                  <a
                    href={`https://meet.jit.si/${encodeURIComponent(upcoming.meetingRoom)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonClasses("secondary", "sm")}
                  >
                    <Video className="h-4 w-4" aria-hidden="true" />
                    Join video room
                  </a>
                ) : null}
              </div>
            </article>
          ) : (
            <EmptyState
              icon={<CalendarCheck2 className="h-6 w-6" aria-hidden="true" />}
              title="No appointment coming up"
              description="When you book a consultation it will appear here with reminders and a join link."
              action={
                <Link href="/doctors" className={buttonClasses("primary", "sm")}>
                  Find a doctor
                </Link>
              }
            />
          )}
        </div>
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section data-dash-reveal aria-labelledby="recent-title" className="card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 id="recent-title" className="font-display text-lg font-semibold text-ink">
              Recent consultations
            </h2>
            <ClipboardList className="h-4 w-4 text-muted" aria-hidden="true" />
          </div>

          {recent.length === 0 ? (
            <p className="mt-4 rounded-card border border-dashed border-line bg-surface-2 px-4 py-8 text-center text-sm text-muted">
              Your completed consultations will be listed here.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {recent.map((item) => (
                <li key={item.id}>
                  <Link
                    href={`/appointments/${item.id}`}
                    className="flex items-center gap-3 py-3 transition hover:bg-surface-2/60"
                  >
                    <Avatar name={item.doctor.fullName} src={item.doctor.avatarUrl} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink">
                        {item.doctor.fullName}
                      </span>
                      <span className="block truncate text-xs text-muted">
                        {item.doctor.specialization} · {formatDate(item.date)} ·{" "}
                        {formatTime(item.startTime)}
                      </span>
                    </span>
                    <Badge variant={STATUS_TONE[item.status]}>{STATUS_LABEL[item.status]}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          id="reviewable"
          data-dash-reveal
          aria-labelledby="reviewable-title"
          className="card p-5 sm:p-6"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 id="reviewable-title" className="font-display text-lg font-semibold text-ink">
              Waiting for your review
            </h2>
            <Star className="h-4 w-4 text-marigold" aria-hidden="true" />
          </div>

          {reviewable.length === 0 ? (
            <p className="mt-4 rounded-card border border-dashed border-line bg-surface-2 px-4 py-8 text-center text-sm text-muted">
              Nothing to review right now. Reviews unlock after a consultation is completed.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {reviewable.map((entry) => {
                const recentItem = recentById.get(entry.id);
                const name = recentItem?.doctor.fullName ?? "This consultation";
                return (
                  <li
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-surface-2 px-4 py-3"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-ink">{name}</span>
                      <span className="block text-xs text-muted">
                        {recentItem
                          ? `${formatDate(recentItem.date)} · ${recentItem.doctor.specialization}`
                          : "Completed consultation"}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setReviewFor({ id: entry.id, name })}
                      className={buttonClasses("secondary", "sm")}
                    >
                      <Star className="h-4 w-4" aria-hidden="true" />
                      Leave a review
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <Link
            href="/assistant"
            className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-primary-ink hover:underline"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Ask the assistant about your next visit
          </Link>
        </section>
      </div>

      <ReviewModal
        open={reviewFor !== null}
        appointmentId={reviewFor?.id ?? null}
        doctorName={reviewFor?.name ?? ""}
        onClose={() => setReviewFor(null)}
      />
    </div>
  );
}
