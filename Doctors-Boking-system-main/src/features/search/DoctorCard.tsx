"use client";

import Link from "next/link";
import { BadgeCheck, Clock3, MapPin, Languages, Video, Building2 } from "lucide-react";
import type { DoctorCardDto } from "../../lib/types";
import { Avatar } from "../../components/ui/Avatar";
import { Rating } from "../../components/ui/Rating";
import { Badge } from "../../components/ui/Badge";
import { buttonClasses } from "../../components/ui/Button";
import { formatInr, formatDateShort, formatTime } from "../../lib/format";
import { cn } from "../../lib/cn";

/**
 * The doctor card — hover lift + hairline border, all fields from the API.
 */
export function DoctorCard({ doctor, index = 0 }: { doctor: DoctorCardDto; index?: number }) {
  const next = doctor.nextAvailable;

  return (
    <article
      className="card group relative flex h-full flex-col p-5 transition-all duration-300 ease-pulse hover:-translate-y-1 hover:border-primary/35 hover:shadow-lift"
      style={{ ["--stagger" as string]: `${index * 40}ms` }}
    >
      <div className="flex items-start gap-3.5">
        <Avatar name={doctor.fullName} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3 className="truncate font-display text-base font-semibold tracking-tight text-ink">
              {doctor.fullName}
            </h3>
            {doctor.status === "VERIFIED" ? (
              <BadgeCheck className="h-4 w-4 shrink-0 text-primary" aria-label="Verified doctor" />
            ) : null}
          </div>
          <p className="truncate text-sm text-muted">
            {doctor.specialization.name} · {doctor.qualification}
          </p>
          <p className="tabular mt-1 font-mono text-xs text-muted">
            {doctor.experienceYears} yrs exp
          </p>
        </div>
      </div>

      <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <Rating value={doctor.rating} showValue size="sm" />
        <span className="text-xs text-muted">
          {doctor.reviewCount} {doctor.reviewCount === 1 ? "review" : "reviews"}
        </span>
      </div>

      <dl className="mt-3 space-y-1.5 text-sm text-muted">
        <div className="flex items-start gap-2">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <dd className="truncate">
            {doctor.city ?? "Location not set"}
            {doctor.clinicNames.length > 0 ? ` · ${doctor.clinicNames[0]}` : ""}
          </dd>
        </div>
        <div className="flex items-start gap-2">
          <Languages className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <dd className="truncate">{doctor.languages.join(", ") || "Languages not listed"}</dd>
        </div>
        {next ? (
          <div className="flex items-start gap-2 text-primary-ink">
            <Clock3 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <dd className="tabular">
              Next free · {formatDateShort(next.date)}, {formatTime(next.time)}
            </dd>
          </div>
        ) : (
          <div className="flex items-start gap-2">
            <Clock3 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <dd>No open slots in the next 14 days</dd>
          </div>
        )}
      </dl>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {doctor.modes.includes("VIDEO") ? (
          <Badge variant="outline" icon={<Video className="h-3 w-3" aria-hidden="true" />}>
            Video
          </Badge>
        ) : null}
        {doctor.modes.includes("IN_PERSON") ? (
          <Badge variant="outline" icon={<Building2 className="h-3 w-3" aria-hidden="true" />}>
            Clinic
          </Badge>
        ) : null}
        {doctor.modes.includes("AUDIO") ? <Badge variant="outline">Audio</Badge> : null}
        {doctor.modes.includes("CHAT") ? <Badge variant="outline">Chat</Badge> : null}
      </div>

      <div className="mt-auto flex items-end justify-between gap-3 border-t border-line pt-4">
        <div>
          <p className="label-eyebrow">Consultation fee</p>
          <p className="tabular font-display text-lg font-semibold text-ink">
            {formatInr(doctor.consultationFee)}
            <span className="ml-1.5 text-xs font-normal text-muted">
              clinic · {formatInr(doctor.onlineFee)} online
            </span>
          </p>
        </div>
        <Link
          href={`/doctors/${doctor.id}`}
          className={cn(buttonClasses("primary", "sm"), "shrink-0")}
          aria-label={`View profile of ${doctor.fullName}`}
        >
          View profile
        </Link>
      </div>
    </article>
  );
}
