"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  Clock3,
  GraduationCap,
  Languages,
  MapPin,
  Star,
} from "lucide-react";
import { http } from "@/lib/api";
import { qk } from "@/lib/queryKeys";
import { useMotionContext, revealOnScroll } from "@/lib/motion";
import type { DoctorProfileDto } from "@/lib/types";
import { formatDateShort, formatInr, formatTime, relativeTime } from "@/lib/format";
import { Avatar } from "@/components/ui/Avatar";
import { Badge, VerifiedBadge } from "@/components/ui/Badge";
import { Rating } from "@/components/ui/Rating";
import { buttonClasses } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { BookingPanel } from "@/features/booking/BookingPanel";

function ProfileSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6" aria-hidden="true">
      <div className="card p-6">
        <div className="flex items-start gap-4">
          <Skeleton className="h-20 w-20 rounded-full" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-6 w-1/2" />
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </div>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="card h-72 p-6">
          <Skeleton className="h-4 w-32" />
          <div className="mt-4 space-y-3">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-5/6" />
            <Skeleton className="h-3 w-4/6" />
          </div>
        </div>
        <div className="card h-72 p-6">
          <Skeleton className="h-4 w-40" />
        </div>
      </div>
    </div>
  );
}

export function DoctorProfileScreen({ doctorId }: { doctorId: string }) {
  const query = useQuery({
    queryKey: qk.doctors.detail(doctorId),
    queryFn: () => http.get<DoctorProfileDto>(`/doctors/${doctorId}`),
    retry: (count, error) => {
      const status = (error as { status?: number })?.status ?? 0;
      return status !== 404 && count < 2;
    },
  });

  useMotionContext(() => {
    const tweens = revealOnScroll("[data-profile-reveal]");
    return () => tweens.forEach((tween) => tween.kill());
  }, [query.data?.id]);

  if (query.isPending) return <ProfileSkeleton />;

  if (query.isError) {
    const notFound = (query.error as { status?: number })?.status === 404;
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
        {notFound ? (
          <EmptyState
            title="Doctor not found"
            description="This profile may have been removed or the link is out of date."
            action={
              <Link href="/doctors" className={buttonClasses("primary", "sm")}>
                Back to search
              </Link>
            }
          />
        ) : (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        )}
      </div>
    );
  }

  const profile = query.data;
  const breakdown = profile.ratingBreakdown ?? [];
  const maxCount = Math.max(1, ...breakdown.map((row) => row.count));

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:py-12">
      <Link
        href="/doctors"
        className="inline-flex items-center gap-1.5 text-sm text-muted transition hover:text-primary-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        All doctors
      </Link>

      <header data-profile-reveal className="card mt-4 p-5 sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <Avatar name={profile.fullName} src={profile.avatarUrl} size="xl" meaningful />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                {profile.fullName}
              </h1>
              {profile.verified ? <VerifiedBadge /> : <Badge variant="marigold">Unverified</Badge>}
            </div>
            <p className="mt-1 text-sm text-muted">
              {profile.specialization.name} · {profile.qualification}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
              <span className="inline-flex items-center gap-1.5">
                <Rating value={profile.rating} showValue size="sm" />
                <span>({profile.reviewCount} reviews)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <BadgeCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                {profile.experienceYears} yrs experience
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Languages className="h-4 w-4" aria-hidden="true" />
                {profile.languages.join(", ") || "Not listed"}
              </span>
              {profile.avgResponseMins ? (
                <span className="inline-flex items-center gap-1.5">
                  <Clock3 className="h-4 w-4" aria-hidden="true" />
                  ~{profile.avgResponseMins} min response
                </span>
              ) : null}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {profile.allowsVideo ? <Badge variant="primary">Video consults</Badge> : null}
              {profile.clinics.length > 0 ? <Badge variant="outline">In-clinic</Badge> : null}
              {profile.allowsChat ? <Badge variant="outline">Chat</Badge> : null}
              {profile.allowsAudio ? <Badge variant="outline">Audio</Badge> : null}
            </div>
          </div>

          <div className="shrink-0 rounded-card border border-line bg-surface-2 px-4 py-3 sm:text-right">
            <p className="label-eyebrow">Consultation fee</p>
            <p className="tabular font-display text-2xl font-bold text-ink">
              {formatInr(profile.consultationFee)}
            </p>
            <p className="tabular text-xs text-muted">video {formatInr(profile.onlineFee)}</p>
            {profile.nextAvailable ? (
              <p className="mt-2 text-xs font-medium text-primary-ink">
                Next free · {formatDateShort(profile.nextAvailable.date)},{" "}
                {formatTime(profile.nextAvailable.time)}
              </p>
            ) : (
              <p className="mt-2 text-xs text-muted">No open slots in the next 14 days</p>
            )}
          </div>
        </div>
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_23rem] lg:items-start">
        <div className="space-y-6">
          {profile.bio ? (
            <section data-profile-reveal aria-labelledby="bio-title" className="card p-5 sm:p-6">
              <h2 id="bio-title" className="font-display text-lg font-semibold text-ink">
                About {profile.fullName.split(" ")[0]}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">{profile.bio}</p>
            </section>
          ) : null}

          {profile.qualifications.length > 0 ? (
            <section
              data-profile-reveal
              aria-labelledby="quals-title"
              className="card p-5 sm:p-6"
            >
              <h2 id="quals-title" className="flex items-center gap-2 font-display text-lg font-semibold text-ink">
                <GraduationCap className="h-5 w-5 text-primary" aria-hidden="true" />
                Qualifications
              </h2>
              <ul className="mt-3 divide-y divide-line">
                {profile.qualifications.map((qualification) => (
                  <li key={qualification.id} className="flex items-baseline justify-between gap-3 py-2.5">
                    <span className="text-sm font-medium text-ink">{qualification.degree}</span>
                    <span className="text-xs text-muted">
                      {qualification.institution ?? ""}
                      {qualification.year ? ` · ${qualification.year}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {profile.clinics.length > 0 ? (
            <section data-profile-reveal aria-labelledby="clinics-title" className="card p-5 sm:p-6">
              <h2 id="clinics-title" className="flex items-center gap-2 font-display text-lg font-semibold text-ink">
                <Building2 className="h-5 w-5 text-primary" aria-hidden="true" />
                Clinics
              </h2>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {profile.clinics.map((clinic) => (
                  <li key={clinic.id} className="rounded-card border border-line bg-surface-2 p-4">
                    <p className="font-medium text-ink">{clinic.name}</p>
                    <p className="mt-1 flex items-start gap-1.5 text-xs text-muted">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {clinic.address}, {clinic.city}, {clinic.state}
                    </p>
                    {clinic.openingHours ? (
                      <p className="mt-1.5 text-xs text-muted">{clinic.openingHours}</p>
                    ) : null}
                    {clinic.phone ? (
                      <a
                        href={`tel:${clinic.phone}`}
                        className="mt-1.5 inline-block text-xs font-medium text-primary-ink hover:underline"
                      >
                        {clinic.phone}
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section data-profile-reveal aria-labelledby="reviews-title" className="card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="reviews-title" className="font-display text-lg font-semibold text-ink">
                Patient reviews
              </h2>
              <p className="tabular text-sm text-muted">{profile.reviewCount} total</p>
            </div>

            <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="flex flex-col items-center sm:w-40">
                <p className="tabular font-display text-4xl font-extrabold text-ink">
                  {profile.rating.toFixed(1)}
                </p>
                <Rating value={profile.rating} size="md" />
                <p className="mt-1 text-xs text-muted">out of 5</p>
              </div>
              <ul className="flex-1 space-y-1.5">
                {breakdown.map((row) => (
                  <li key={row.star} className="flex items-center gap-2 text-xs text-muted">
                    <span className="tabular w-6 shrink-0">{row.star}★</span>
                    <span
                      className="h-2 flex-1 overflow-hidden rounded-pill bg-surface-2"
                      role="img"
                      aria-label={`${row.count} reviews with ${row.star} stars`}
                    >
                      <span
                        className="block h-full rounded-pill bg-marigold"
                        style={{ width: `${Math.round((row.count / maxCount) * 100)}%` }}
                      />
                    </span>
                    <span className="tabular w-8 shrink-0 text-right">{row.count}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-5">
              {profile.reviews.length === 0 ? (
                <p className="rounded-card border border-dashed border-line bg-surface-2 px-4 py-6 text-center text-sm text-muted">
                  No reviews yet. Reviews appear after a completed consultation.
                </p>
              ) : (
                <ul className="divide-y divide-line">
                  {profile.reviews.map((review) => (
                    <li key={review.id} className="py-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-medium text-ink">{review.patientName}</p>
                        <p className="font-mono text-[0.65rem] uppercase tracking-[0.14em] text-muted">
                          {relativeTime(review.createdAt)}
                        </p>
                      </div>
                      <div className="mt-1">
                        <Rating value={review.rating} size="sm" />
                      </div>
                      {review.comment ? (
                        <p className="mt-2 text-sm leading-relaxed text-muted">{review.comment}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="mt-4 flex items-center gap-1.5 text-xs text-muted">
              <Star className="h-3.5 w-3.5 text-marigold" aria-hidden="true" />
              Ratings are recomputed by the API whenever a consultation completes.
            </div>
          </section>
        </div>

        <div className="lg:sticky lg:top-24">
          <BookingPanel profile={profile} />
        </div>
      </div>

      <div className="mt-8">
        <Link
          href="/assistant"
          className={buttonClasses("secondary", "md")}
        >
          Not sure this is the right speciality? Ask the assistant
        </Link>
      </div>
    </div>
  );
}
