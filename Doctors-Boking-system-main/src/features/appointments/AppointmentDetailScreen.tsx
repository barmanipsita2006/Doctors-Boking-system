"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CalendarClock,
  ClipboardX,
  IndianRupee,
  MapPin,
  Receipt,
  StickyNote,
  UserRound,
  Video,
  History,
} from "lucide-react";
import { http } from "@/lib/api";
import { qk } from "@/lib/queryKeys";
import { revealOnScroll, useMotionContext } from "@/lib/motion";
import { friendlyMessage, getErrorCode } from "@/lib/errors";
import type { AppointmentDetail } from "@/lib/types";
import {
  MODE_LABEL,
  STATUS_LABEL,
  STATUS_TONE,
  formatDate,
  formatDateTime,
  formatInr,
  formatTime,
} from "@/lib/format";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { CancelModal } from "./CancelModal";
import { RescheduleModal } from "./RescheduleModal";
import { PaymentBadge } from "./PaymentBadge";
import { PrescriptionView, NoPrescription } from "./PrescriptionView";
import { StatusTimeline } from "./StatusTimeline";

/** Actions a PATIENT may take — mirrors the API's state machine (§78). */
function patientActions(status: AppointmentDetail["status"]): { cancel: boolean; reschedule: boolean } {
  return {
    cancel: status === "PENDING" || status === "CONFIRMED",
    reschedule: status === "PENDING" || status === "CONFIRMED",
  };
}

export function AppointmentDetailScreen({ appointmentId }: { appointmentId: string }) {
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: qk.appointments.detail(appointmentId),
    queryFn: () => http.get<AppointmentDetail>(`/appointments/${appointmentId}`),
    retry: (count, error) => (error as { status?: number })?.status !== 404 && count < 2,
  });

  useMotionContext(() => {
    const tweens = revealOnScroll("[data-appt-detail-reveal]");
    return () => tweens.forEach((tween) => tween.kill());
  }, [query.data?.id]);

  const cancelMutation = useMutation({
    mutationFn: (reason: string) =>
      http.delete<unknown>(`/appointments/${appointmentId}`, {
        data: reason ? { reason } : {},
      }),
    onSuccess: () => {
      toast.success("Appointment cancelled", "Your slot has been released.");
      setCancelOpen(false);
      setCancelError(null);
      void queryClient.invalidateQueries({ queryKey: qk.appointments.detail(appointmentId) });
      void queryClient.invalidateQueries({ queryKey: ["appointments"] });
      void queryClient.invalidateQueries({ queryKey: qk.dashboard });
    },
    onError: (error) => {
      if (getErrorCode(error) === "INVALID_TRANSITION") {
        setCancelError("This appointment can no longer be cancelled.");
        return;
      }
      setCancelError(friendlyMessage(error, "We couldn't cancel this appointment."));
    },
  });

  if (query.isPending) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-5 px-4 py-8 sm:px-6" aria-hidden="true">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-44 rounded-card" />
        <div className="grid gap-5 lg:grid-cols-2">
          <Skeleton className="h-64 rounded-card" />
          <Skeleton className="h-64 rounded-card" />
        </div>
      </div>
    );
  }

  if (query.isError) {
    const notFound = (query.error as { status?: number })?.status === 404;
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-16 sm:px-6">
        {notFound ? (
          <div className="card px-6 py-12 text-center">
            <h1 className="font-display text-xl font-semibold text-ink">
              Appointment not found
            </h1>
            <p className="mt-2 text-sm text-muted">
              It may have been cancelled, or you are looking at someone else&apos;s booking.
            </p>
            <Link href="/appointments" className={`${buttonClasses("primary", "sm")} mt-5`}>
              Back to appointments
            </Link>
          </div>
        ) : (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        )}
      </div>
    );
  }

  const appointment = query.data;
  const actions = patientActions(appointment.status);
  const canPay =
    appointment.payment !== null && appointment.payment.status === "CREATED";
  const canJoin =
    appointment.mode === "VIDEO" &&
    appointment.meetingRoom !== null &&
    (appointment.status === "CONFIRMED" || appointment.status === "RESCHEDULED");

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:py-12">
      <Link
        href="/appointments"
        className="inline-flex items-center gap-1.5 text-sm text-muted transition hover:text-primary-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        All appointments
      </Link>

      <header data-appt-detail-reveal className="card mt-4 p-5 sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <Avatar
            name={appointment.doctor.fullName}
            src={appointment.doctor.avatarUrl}
            size="lg"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
                {appointment.doctor.fullName}
              </h1>
              <Badge variant={STATUS_TONE[appointment.status]}>
                {STATUS_LABEL[appointment.status]}
              </Badge>
              {appointment.payment ? <PaymentBadge status={appointment.payment.status} /> : null}
            </div>
            <p className="mt-1 text-sm text-muted">
              {appointment.doctor.specialization.name} · {MODE_LABEL[appointment.mode]}
            </p>
            <p className="tabular mt-3 font-display text-xl font-semibold text-ink">
              {formatDate(appointment.date)} · {formatTime(appointment.startTime)}–
              {formatTime(appointment.endTime)} IST
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:items-end">
            {canJoin ? (
              <a
                href={`https://meet.jit.si/${encodeURIComponent(appointment.meetingRoom ?? "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClasses("primary", "md")}
              >
                <Video className="h-4 w-4" aria-hidden="true" />
                Join video consult
              </a>
            ) : null}
            {canPay ? (
              <Link href={`/appointments/${appointment.id}/pay`} className={buttonClasses("primary", "md")}>
                <IndianRupee className="h-4 w-4" aria-hidden="true" />
                Pay {formatInr(appointment.payment?.amount ?? 0)}
              </Link>
            ) : null}
            {actions.reschedule ? (
              <Button
                variant="secondary"
                onClick={() => setRescheduleOpen(true)}
                iconLeft={<CalendarClock className="h-4 w-4" aria-hidden="true" />}
              >
                Request reschedule
              </Button>
            ) : null}
            {actions.cancel ? (
              <Button
                variant="danger"
                onClick={() => {
                  setCancelError(null);
                  setCancelOpen(true);
                }}
                iconLeft={<ClipboardX className="h-4 w-4" aria-hidden="true" />}
              >
                Cancel appointment
              </Button>
            ) : null}
          </div>
        </div>

        {appointment.mode === "VIDEO" && !canJoin ? (
          <p className="mt-4 rounded-lg border border-line bg-surface-2 px-3 py-2 text-xs text-muted">
            The video link unlocks once the doctor confirms the appointment.
          </p>
        ) : null}

        <dl className="mt-6 grid gap-4 border-t border-line pt-5 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="label-eyebrow">Reason for the visit</dt>
            <dd className="mt-1 text-sm text-ink">{appointment.reason || "Not provided"}</dd>
          </div>
          <div>
            <dt className="label-eyebrow">Clinic</dt>
            <dd className="mt-1 flex items-start gap-1.5 text-sm text-ink">
              {appointment.clinic ? (
                <>
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <span>
                    {appointment.clinic.name}
                    <span className="block text-xs text-muted">
                      {appointment.clinic.address}, {appointment.clinic.city}
                    </span>
                  </span>
                </>
              ) : (
                "Video consultation — no clinic visit"
              )}
            </dd>
          </div>
          <div>
            <dt className="label-eyebrow">Patient</dt>
            <dd className="mt-1 flex items-start gap-1.5 text-sm text-ink">
              <UserRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              <span>
                {appointment.patient.fullName}
                <span className="block text-xs text-muted">{appointment.patient.email}</span>
              </span>
            </dd>
          </div>
          {appointment.doctorNotes ? (
            <div className="sm:col-span-2 lg:col-span-3">
              <dt className="label-eyebrow flex items-center gap-1.5">
                <StickyNote className="h-3.5 w-3.5" aria-hidden="true" />
                Doctor&apos;s notes
              </dt>
              <dd className="mt-1 text-sm leading-relaxed text-muted">
                {appointment.doctorNotes}
              </dd>
            </div>
          ) : null}
        </dl>

        {appointment.rescheduleRequestDate ? (
          <p className="mt-4 rounded-lg border border-marigold/40 bg-marigold-soft px-3 py-2.5 text-sm text-marigold-ink">
            Reschedule requested for {formatDate(appointment.rescheduleRequestDate)} at{" "}
            {formatTime(appointment.rescheduleRequestTime ?? "")}
            {appointment.rescheduleReason ? ` — “${appointment.rescheduleReason}”` : ""}. Your
            original slot ({appointment.originalDate ? formatDate(appointment.originalDate) : "the current one"} at{" "}
            {appointment.originalStartTime ? formatTime(appointment.originalStartTime) : "the current time"})
            stays held until the doctor responds.
          </p>
        ) : null}

        {appointment.cancelReason ? (
          <p className="mt-4 rounded-lg border border-accent/30 bg-accent-soft px-3 py-2.5 text-sm text-accent-ink">
            Cancelled: {appointment.cancelReason}
          </p>
        ) : null}
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-2 lg:items-start">
        <section
          data-appt-detail-reveal
          aria-labelledby="history-title"
          className="card p-5 sm:p-6"
        >
          <h2
            id="history-title"
            className="flex items-center gap-2 font-display text-lg font-semibold text-ink"
          >
            <History className="h-4 w-4 text-primary" aria-hidden="true" />
            Status history
          </h2>
          <div className="mt-4">
            <StatusTimeline history={appointment.statusHistory ?? []} />
          </div>
          <p className="mt-4 flex items-center gap-1.5 border-t border-line pt-3 text-xs text-muted">
            <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
            Created {formatDateTime(appointment.createdAt)}
            {appointment.payment
              ? ` · payment ${appointment.payment.status.toLowerCase()}`
              : ""}
          </p>
        </section>

        <section
          data-appt-detail-reveal
          aria-labelledby="rx-title"
          className="card p-5 sm:p-6"
        >
          <h2 id="rx-title" className="font-display text-lg font-semibold text-ink">
            Prescription
          </h2>
          <div className="mt-3">
            {appointment.prescription ? (
              <PrescriptionView
                prescription={appointment.prescription}
                doctorLabel={`${appointment.doctor.fullName} · ${appointment.doctor.specialization.name}`}
              />
            ) : (
              <NoPrescription />
            )}
          </div>
        </section>
      </div>

      <CancelModal
        open={cancelOpen}
        appointmentLabel={`${formatDate(appointment.date)} at ${formatTime(appointment.startTime)} with ${appointment.doctor.fullName}`}
        pending={cancelMutation.isPending}
        error={cancelError}
        onClose={() => setCancelOpen(false)}
        onConfirm={(reason) => cancelMutation.mutate(reason)}
      />

      <RescheduleModal
        open={rescheduleOpen}
        appointmentId={appointment.id}
        doctorId={appointment.doctor.id}
        currentLabel={`${formatDate(appointment.date)} at ${formatTime(appointment.startTime)}`}
        onClose={() => setRescheduleOpen(false)}
        onDone={() => {
          void queryClient.invalidateQueries({ queryKey: qk.appointments.detail(appointmentId) });
          void queryClient.invalidateQueries({ queryKey: ["appointments"] });
          void queryClient.invalidateQueries({ queryKey: qk.dashboard });
          router.refresh();
        }}
      />
    </div>
  );
}
