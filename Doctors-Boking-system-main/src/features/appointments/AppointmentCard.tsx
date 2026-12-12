"use client";

import Link from "next/link";
import { CalendarX2, ChevronLeft, ChevronRight, MapPin, Video } from "lucide-react";
import type { AppointmentListItem } from "@/lib/types";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import {
  MODE_LABEL,
  STATUS_LABEL,
  STATUS_TONE,
  formatDate,
  formatTime,
} from "@/lib/format";
import { PaymentBadge } from "./PaymentBadge";

export function AppointmentCard({ appointment }: { appointment: AppointmentListItem }) {
  const payment = appointment.payment;

  return (
    <article className="card flex flex-col gap-4 p-5 transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-lift">
      <div className="flex items-start gap-3.5">
        <Avatar
          name={appointment.doctor.fullName}
          src={appointment.doctor.avatarUrl}
          size="md"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-base font-semibold text-ink">
            {appointment.doctor.fullName}
          </p>
          <p className="truncate text-sm text-muted">{appointment.doctor.specialization}</p>
        </div>
        <Badge variant={STATUS_TONE[appointment.status]}>
          {STATUS_LABEL[appointment.status]}
        </Badge>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <div>
          <dt className="label-eyebrow">Date</dt>
          <dd className="tabular text-ink">{formatDate(appointment.date)}</dd>
        </div>
        <div>
          <dt className="label-eyebrow">Time</dt>
          <dd className="tabular text-ink">
            {formatTime(appointment.startTime)} – {formatTime(appointment.endTime)}
          </dd>
        </div>
        <div>
          <dt className="label-eyebrow">Mode</dt>
          <dd className="inline-flex items-center gap-1.5 text-ink">
            {appointment.mode === "VIDEO" ? (
              <Video className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {MODE_LABEL[appointment.mode]}
          </dd>
        </div>
        <div>
          <dt className="label-eyebrow">Payment</dt>
          <dd>
            {payment ? <PaymentBadge status={payment.status} /> : <span className="text-muted">—</span>}
          </dd>
        </div>
      </dl>

      {appointment.rescheduleRequestDate ? (
        <p className="rounded-lg border border-marigold/40 bg-marigold-soft px-3 py-2 text-xs text-marigold-ink">
          Reschedule requested for {formatDate(appointment.rescheduleRequestDate)} ·{" "}
          {formatTime(appointment.rescheduleRequestTime ?? "")} — waiting for the doctor.
        </p>
      ) : null}

      <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-4">
        {appointment.clinic ? (
          <p className="truncate text-xs text-muted">{appointment.clinic.name}</p>
        ) : (
          <span />
        )}
        <Link
          href={`/appointments/${appointment.id}`}
          className={buttonClasses("secondary", "sm")}
          aria-label={`Open appointment with ${appointment.doctor.fullName} on ${formatDate(appointment.date)}`}
        >
          Open
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

export function AppointmentsEmpty({ filtered }: { filtered: boolean }) {
  return (
    <EmptyShell
      title={filtered ? "No appointments match these filters" : "No appointments yet"}
      description={
        filtered
          ? "Clear the filters to see your full history."
          : "When you book a consultation it shows up here with reminders, join links and prescriptions."
      }
      filtered={filtered}
    />
  );
}

function EmptyShell({
  title,
  description,
  filtered,
}: {
  title: string;
  description: string;
  filtered: boolean;
}) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-2 text-muted">
        <CalendarX2 className="h-6 w-6" aria-hidden="true" />
      </span>
      <div className="max-w-sm space-y-1">
        <h3 className="font-display text-base font-semibold text-ink">{title}</h3>
        <p className="text-sm text-muted">{description}</p>
      </div>
      <Link
        href={filtered ? "/appointments" : "/doctors"}
        className={buttonClasses(filtered ? "secondary" : "primary", "sm")}
      >
        {filtered ? "Clear filters" : "Find a doctor"}
      </Link>
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Appointment pages" className="mt-6 flex items-center justify-center gap-3">
      <button
        type="button"
        className={buttonClasses("secondary", "sm")}
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        Previous
      </button>
      <p className="tabular text-sm text-muted" aria-live="polite">
        Page {page} of {totalPages}
      </p>
      <button
        type="button"
        className={buttonClasses("secondary", "sm")}
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
      >
        Next
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </nav>
  );
}
