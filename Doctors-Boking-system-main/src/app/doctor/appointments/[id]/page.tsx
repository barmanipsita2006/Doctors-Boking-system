"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarClock,
  Check,
  FileText,
  IndianRupee,
  MapPin,
  MessageSquare,
  RotateCcw,
  ShieldAlert,
  User,
  Video,
  X,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { http } from "@/lib/api";
import { getErrorCode } from "@/lib/errors";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { Textarea } from "@/components/ui/Input";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import {
  formatDate,
  formatDateTime,
  formatInr,
  formatTime,
  MODE_LABEL,
} from "@/lib/format";
import type { AppointmentDetailRaw, DoctorTransition, NormalizedAppointmentDetail } from "../../types";
import { dk } from "../../lib/keys";
import { normalizeAppointmentDetail } from "../../lib/normalize";
import { availableTransitions, TRANSITION_COPY } from "../../lib/utils";
import { PageHeader } from "../../components/PageHeader";
import { StatusBadge } from "../../components/StatusBadge";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { LinkButton } from "../../components/LinkButton";

interface PendingAction {
  kind: "transition" | "reschedule";
  target?: DoctorTransition;
  approve?: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  tone: "primary" | "danger";
}

export default function AppointmentDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [pending, setPending] = useState<PendingAction | null>(null);
  const [note, setNote] = useState("");
  const [inlineError, setInlineError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: dk.appointment(id),
    queryFn: () => http.get<AppointmentDetailRaw>(`/appointments/${id}`),
    select: normalizeAppointmentDetail,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: dk.appointment(id) });
    void queryClient.invalidateQueries({ queryKey: ["doctor", "appointments"] });
    void queryClient.invalidateQueries({ queryKey: dk.stats });
  };

  const fail = (error: unknown) => {
    const code = getErrorCode(error);
    const message =
      code === "INVALID_TRANSITION"
        ? "This appointment changed while you were looking at it. Refresh to see its current state before retrying."
        : code === "CONFLICT"
          ? "That conflicts with the appointment's current state — refresh and try again."
          : error instanceof Error
            ? error.message
            : "Something went wrong. Please try again.";
    setInlineError(message);
    if (code === "INVALID_TRANSITION" || code === "CONFLICT") invalidate();
  };

  const transition = useMutation({
    mutationFn: (input: { status: DoctorTransition; note?: string }) =>
      http.patch<unknown>(`/appointments/${id}/status`, input),
    onSuccess: (_data, input) => {
      setPending(null);
      setNote("");
      setInlineError(null);
      invalidate();
      toast.success(`Appointment ${input.status.toLowerCase()}`, "The patient has been notified.");
    },
    onError: fail,
  });

  const respondReschedule = useMutation({
    mutationFn: (approve: boolean) =>
      http.post<unknown>(`/appointments/${id}/reschedule/respond`, { approve }),
    onSuccess: (_data, approve) => {
      setPending(null);
      setInlineError(null);
      invalidate();
      toast.success(
        approve ? "Reschedule approved" : "Reschedule declined",
        approve
          ? "The visit moved to the patient's requested slot."
          : "The original slot is unchanged."
      );
    },
    onError: fail,
  });

  const busy = transition.isPending || respondReschedule.isPending;

  const confirm = () => {
    if (!pending) return;
    if (pending.kind === "transition" && pending.target) {
      transition.mutate({ status: pending.target, note: note.trim() || undefined });
    } else if (pending.kind === "reschedule") {
      respondReschedule.mutate(Boolean(pending.approve));
    }
  };

  if (query.isLoading) {
    return (
      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-4">
          <Skeleton className="h-28 w-full rounded-card" />
          <Skeleton className="h-64 w-full rounded-card" />
        </div>
        <div className="space-y-4">
          <Skeleton className="h-44 w-full rounded-card" />
          <Skeleton className="h-44 w-full rounded-card" />
        </div>
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <div className="mx-auto max-w-xl">
        <ErrorState
          error={query.error}
          onRetry={() => query.refetch()}
          title="We couldn't open this appointment"
        />
        <div className="mt-4 text-center">
          <Button variant="quiet" onClick={() => router.push("/doctor/appointments")}>
            Back to appointments
          </Button>
        </div>
      </div>
    );
  }

  const appointment: NormalizedAppointmentDetail = query.data;
  const options = availableTransitions(appointment.status);
  const hasReschedule = Boolean(
    appointment.rescheduleRequestDate && appointment.rescheduleRequestTime
  );
  const canPrescribe =
    (appointment.status === "CONFIRMED" || appointment.status === "COMPLETED") &&
    !appointment.prescriptionId;

  return (
    <>
      <div className="no-print mb-4">
        <Link
          href="/doctor/appointments"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          All appointments
        </Link>
      </div>

      <PageHeader
        eyebrow={`${formatDate(appointment.date)} · ${formatTime(appointment.startTime)}–${formatTime(appointment.endTime)}`}
        title={appointment.patient.fullName}
        description={appointment.reason ?? "No reason was provided when this visit was booked."}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={appointment.status} className="px-3 py-1 text-xs" />
            {canPrescribe ? (
              <LinkButton
                href={`/doctor/prescriptions/new/${appointment.id}`}
                size="sm"
                iconLeft={<FileText className="h-4 w-4" aria-hidden="true" />}
              >
                Write prescription
              </LinkButton>
            ) : appointment.prescriptionId ? (
              <LinkButton
                href={`/doctor/prescriptions/${appointment.prescriptionId}`}
                variant="secondary"
                size="sm"
                iconLeft={<FileText className="h-4 w-4" aria-hidden="true" />}
              >
                View prescription
              </LinkButton>
            ) : null}
          </div>
        }
      />

      {inlineError ? (
        <div
          role="alert"
          className="no-print mb-5 flex items-start justify-between gap-3 rounded-card border border-accent/40 bg-accent-soft px-4 py-3"
        >
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-accent-ink" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-accent-ink">Action not applied</p>
              <p className="mt-0.5 text-sm leading-relaxed text-muted">{inlineError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setInlineError(null)}
            aria-label="Dismiss error"
            className="rounded p-1 text-muted hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-5">
          {/* Actions */}
          <section className="doc-panel no-print" aria-labelledby="actions-heading">
            <div className="doc-panel-head">
              <h3 id="actions-heading" className="font-display text-base font-semibold text-ink">
                Decisions
              </h3>
              <span className="font-mono text-[0.62rem] uppercase tracking-[0.16em] text-muted">
                state · {appointment.status}
              </span>
            </div>

            <div className="space-y-4 p-4">
              {hasReschedule ? (
                <div className="rounded-xl border border-marigold/40 bg-marigold-soft p-4">
                  <div className="flex items-start gap-2.5">
                    <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-marigold-ink" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-marigold-ink">
                        Reschedule requested
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-ink">
                        The patient asked to move this visit to{" "}
                        <span className="doc-num font-medium">
                          {formatDate(appointment.rescheduleRequestDate!)} at{" "}
                          {formatTime(appointment.rescheduleRequestTime!)}
                        </span>
                        . Your original slot stays held until you decide.
                      </p>
                      {appointment.rescheduleReason ? (
                        <p className="mt-1.5 text-sm italic text-muted">
                          “{appointment.rescheduleReason}”
                        </p>
                      ) : null}
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          loading={respondReschedule.isPending && pending?.approve === true}
                          onClick={() => {
                            setInlineError(null);
                            setPending({
                              kind: "reschedule",
                              approve: true,
                              title: "Approve the reschedule?",
                              description: `The visit moves to ${formatDate(
                                appointment.rescheduleRequestDate!
                              )} at ${formatTime(appointment.rescheduleRequestTime!)}. The patient is notified immediately.`,
                              confirmLabel: "Approve move",
                              tone: "primary",
                            });
                          }}
                          iconLeft={<Check className="h-4 w-4" aria-hidden="true" />}
                        >
                          Approve
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          loading={respondReschedule.isPending && pending?.approve === false}
                          onClick={() => {
                            setInlineError(null);
                            setPending({
                              kind: "reschedule",
                              approve: false,
                              title: "Decline the reschedule?",
                              description:
                                "The request is dropped and your original slot stays exactly as it is.",
                              confirmLabel: "Decline request",
                              tone: "danger",
                            });
                          }}
                          iconLeft={<X className="h-4 w-4" aria-hidden="true" />}
                        >
                          Decline
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              {options.length === 0 ? (
                <p className="text-sm leading-relaxed text-muted">
                  This appointment is in a terminal state — no further transitions are available.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {options.map((option) => {
                    const copy = TRANSITION_COPY[option];
                    return (
                      <Button
                        key={option}
                        variant={copy.tone}
                        size="sm"
                        onClick={() => {
                          setInlineError(null);
                          setNote("");
                          setPending({
                            kind: "transition",
                            target: option,
                            title: `${copy.label}?`,
                            description: copy.blurb,
                            confirmLabel: copy.label,
                            tone: copy.tone === "danger" ? "danger" : "primary",
                          });
                        }}
                        iconLeft={
                          option === "REJECTED" || option === "NO_SHOW" ? (
                            <X className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Check className="h-4 w-4" aria-hidden="true" />
                          )
                        }
                      >
                        {copy.label}
                      </Button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* Visit */}
          <section className="doc-panel" aria-labelledby="visit-heading">
            <div className="doc-panel-head">
              <h3 id="visit-heading" className="font-display text-base font-semibold text-ink">
                Visit
              </h3>
              <Badge variant="outline">{MODE_LABEL[appointment.mode]}</Badge>
            </div>
            <dl className="grid gap-x-6 gap-y-4 p-4 sm:grid-cols-2">
              <Field label="Date & time">
                <span className="doc-num">
                  {formatDate(appointment.date)} · {formatTime(appointment.startTime)}–
                  {formatTime(appointment.endTime)}
                </span>
              </Field>
              <Field label="Reason for visit">
                <span>{appointment.reason ?? "—"}</span>
              </Field>
              <Field label="Location">
                <span className="inline-flex items-start gap-1.5">
                  {appointment.mode === "VIDEO" ? (
                    <Video className="mt-0.5 h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  ) : (
                    <MapPin className="mt-0.5 h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  )}
                  {appointment.clinic
                    ? `${appointment.clinic.name}${appointment.clinic.city ? `, ${appointment.clinic.city}` : ""}`
                    : appointment.mode === "VIDEO"
                      ? "Video consultation"
                      : "—"}
                </span>
              </Field>
              {appointment.meetingRoom ? (
                <Field label="Meeting room">
                  <span className="doc-num break-all">{appointment.meetingRoom}</span>
                </Field>
              ) : null}
              {appointment.originalDate ? (
                <Field label="Original slot">
                  <span className="doc-num">
                    {formatDate(appointment.originalDate)} ·{" "}
                    {formatTime(appointment.originalStartTime ?? "")}
                  </span>
                </Field>
              ) : null}
              {appointment.cancelReason ? (
                <Field label="Cancellation note">
                  <span>{appointment.cancelReason}</span>
                </Field>
              ) : null}
              <Field label="Booking created">
                <span className="doc-num">{formatDateTime(appointment.createdAt)}</span>
              </Field>
            </dl>
          </section>

          {/* Status history */}
          <section className="doc-panel" aria-labelledby="history-heading">
            <div className="doc-panel-head">
              <h3 id="history-heading" className="font-display text-base font-semibold text-ink">
                Status history
              </h3>
              <span className="font-mono text-[0.62rem] uppercase tracking-[0.16em] text-muted">
                {appointment.statusHistory.length} events
              </span>
            </div>
            <div className="p-4">
              {appointment.statusHistory.length === 0 ? (
                <p className="text-sm text-muted">No status changes recorded yet.</p>
              ) : (
                <ol className="doc-timeline">
                  {appointment.statusHistory.map((entry) => (
                    <li
                      key={entry.id}
                      data-tone={
                        entry.toStatus === "CANCELLED" ||
                        entry.toStatus === "REJECTED" ||
                        entry.toStatus === "NO_SHOW"
                          ? "accent"
                          : entry.toStatus === "PENDING" || entry.toStatus === "RESCHEDULED"
                            ? "marigold"
                            : "primary"
                      }
                    >
                      <p className="text-sm font-medium text-ink">
                        {entry.fromStatus ? (
                          <>
                            <span className="doc-num text-muted">{entry.fromStatus}</span>
                            <span className="mx-1.5 text-muted">→</span>
                          </>
                        ) : null}
                        <span className="doc-num">{entry.toStatus}</span>
                      </p>
                      {entry.note ? (
                        <p className="mt-0.5 text-sm leading-relaxed text-muted">{entry.note}</p>
                      ) : null}
                      <p className="mt-0.5 font-mono text-[0.63rem] uppercase tracking-[0.14em] text-muted">
                        {formatDateTime(entry.createdAt)}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </section>
        </div>

        {/* Right rail */}
        <div className="space-y-5">
          <section className="doc-panel" aria-labelledby="patient-heading">
            <div className="doc-panel-head">
              <h3 id="patient-heading" className="font-display text-base font-semibold text-ink">
                Patient
              </h3>
              <Link
                href={`/doctor/patients/${appointment.patient.id}`}
                className="text-sm font-medium text-primary-ink hover:underline"
              >
                Open record
              </Link>
            </div>
            <div className="p-4">
              <div className="flex items-center gap-3">
                <Avatar name={appointment.patient.fullName} size="lg" meaningful />
                <div className="min-w-0">
                  <p className="truncate font-display text-lg font-semibold text-ink">
                    {appointment.patient.fullName}
                  </p>
                  <p className="truncate text-sm text-muted">
                    {appointment.patient.gender ?? "—"}
                    {appointment.patient.age !== null ? ` · ${appointment.patient.age} yrs` : ""}
                  </p>
                </div>
              </div>
              <dl className="mt-4 space-y-2.5 text-sm">
                <Field label="Email">
                  <span className="break-all">{appointment.patient.email || "—"}</span>
                </Field>
                <Field label="Phone">
                  <span className="doc-num">{appointment.patient.phone ?? "—"}</span>
                </Field>
              </dl>
            </div>
          </section>

          <section className="doc-panel" aria-labelledby="payment-heading">
            <div className="doc-panel-head">
              <h3 id="payment-heading" className="font-display text-base font-semibold text-ink">
                Payment
              </h3>
              {appointment.payment ? (
                <Badge
                  variant={
                    appointment.payment.status === "PAID"
                      ? "primary"
                      : appointment.payment.status === "CREATED"
                        ? "marigold"
                        : "accent"
                  }
                >
                  {appointment.payment.status}
                </Badge>
              ) : null}
            </div>
            <div className="p-4">
              {appointment.payment ? (
                <dl className="space-y-2.5 text-sm">
                  <Field label="Amount">
                    <span className="doc-num text-base font-semibold text-ink">
                      {formatInr(appointment.payment.amount)}
                    </span>
                  </Field>
                  {appointment.payment.provider ? (
                    <Field label="Provider">
                      <span>{appointment.payment.provider}</span>
                    </Field>
                  ) : null}
                  {appointment.payment.paidAt ? (
                    <Field label="Paid at">
                      <span className="doc-num">{formatDateTime(appointment.payment.paidAt)}</span>
                    </Field>
                  ) : null}
                </dl>
              ) : (
                <div className="flex items-start gap-2 text-sm text-muted">
                  <IndianRupee className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <p>No payment record is attached to this appointment.</p>
                </div>
              )}
            </div>
          </section>

          <section className="doc-panel" aria-labelledby="meta-heading">
            <div className="doc-panel-head">
              <h3 id="meta-heading" className="font-display text-base font-semibold text-ink">
                Booked with
              </h3>
            </div>
            <div className="flex items-center gap-3 p-4">
              <Avatar name={appointment.doctor.fullName} size="md" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">
                  Dr. {appointment.doctor.fullName}
                </p>
                <p className="truncate text-xs text-muted">
                  {appointment.doctor.specialization}
                  {appointment.doctor.qualification ? ` · ${appointment.doctor.qualification}` : ""}
                </p>
              </div>
            </div>
          </section>

          <section className="doc-panel no-print" aria-labelledby="quick-heading">
            <div className="doc-panel-head">
              <h3 id="quick-heading" className="font-display text-base font-semibold text-ink">
                Quick actions
              </h3>
            </div>
            <div className="flex flex-col gap-2 p-4">
              <LinkButton
                href="/doctor/chat"
                variant="secondary"
                size="sm"
                fullWidth
                iconLeft={<MessageSquare className="h-4 w-4" aria-hidden="true" />}
              >
                Message the patient
              </LinkButton>
              <LinkButton
                href={`/doctor/patients/${appointment.patient.id}`}
                variant="secondary"
                size="sm"
                fullWidth
                iconLeft={<User className="h-4 w-4" aria-hidden="true" />}
              >
                Patient history & documents
              </LinkButton>
              <LinkButton
                href="/doctor/schedule"
                variant="quiet"
                size="sm"
                fullWidth
                iconLeft={<CalendarClock className="h-4 w-4" aria-hidden="true" />}
              >
                Availability settings
              </LinkButton>
            </div>
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={pending !== null}
        title={pending?.title ?? ""}
        description={pending?.description ?? ""}
        confirmLabel={pending?.confirmLabel ?? "Confirm"}
        confirmVariant={pending?.tone === "danger" ? "danger" : "primary"}
        loading={busy}
        onConfirm={confirm}
        onClose={() => setPending(null)}
      >
        {pending?.kind === "transition" ? (
          <Textarea
            label="Note for the record"
            placeholder="Optional — visible in the status history"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={500}
          />
        ) : null}
      </ConfirmDialog>
    </>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="label-eyebrow">{label}</dt>
      <dd className="mt-1 text-sm leading-relaxed text-ink">{children}</dd>
    </div>
  );
}
