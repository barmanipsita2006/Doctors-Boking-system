"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowRight, Building2, CheckCircle2, Clock3, IndianRupee, Video } from "lucide-react";
import { http } from "@/lib/api";
import { qk } from "@/lib/queryKeys";
import { gsap, prefersReducedMotion } from "@/lib/motion";
import { getErrorCode, friendlyMessage } from "@/lib/errors";
import { todayIso, formatDate, formatTime, formatInr, MODE_LABEL } from "@/lib/format";
import type {
  AppointmentListItem,
  AvailabilityDay,
  AvailabilityResponse,
  ConsultationMode,
  DoctorProfileDto,
} from "@/lib/types";
import { useAuth } from "@/features/auth/AuthProvider";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { DateStrip } from "./DateStrip";
import { SlotGrid } from "./SlotGrid";
import { cn } from "@/lib/cn";

const RANGE_DAYS = 14;

/**
 * Booking flow: date → availability → mode → slot → confirm.
 *
 * The confirm request is `POST /appointments`; a 409 `SLOT_UNAVAILABLE`
 * clears the selection, toasts honestly and refetches the day's slots.
 */
export function BookingPanel({ profile }: { profile: DoctorProfileDto }) {
  const { status } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();

  const supportsVideo = profile.allowsVideo;
  const [mode, setMode] = useState<ConsultationMode>(supportsVideo ? "VIDEO" : "IN_PERSON");
  const [date, setDate] = useState(profile.nextAvailable?.date ?? todayIso());
  const [selected, setSelected] = useState<string | null>(null);
  const [clinicId, setClinicId] = useState(
    profile.clinics.find((clinic) => clinic.isPrimary)?.id ?? profile.clinics[0]?.id ?? ""
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [reason, setReason] = useState("");
  const ctaLabelRef = useRef<HTMLSpanElement | null>(null);

  const rangeQuery = useQuery({
    queryKey: qk.doctors.range(profile.id, todayIso(), RANGE_DAYS),
    queryFn: () =>
      http.get<AvailabilityDay[]>(`/doctors/${profile.id}/availability/range`, {
        params: { from: todayIso(), days: RANGE_DAYS },
      }),
    staleTime: 60_000,
    retry: 0,
  });

  const availabilityQuery = useQuery({
    queryKey: qk.doctors.availability(profile.id, date, mode),
    queryFn: () =>
      http.get<AvailabilityResponse>(`/doctors/${profile.id}/availability`, {
        params: { date, mode },
      }),
  });

  // Changing the day or mode invalidates the current selection.
  useEffect(() => setSelected(null), [date, mode]);

  const slots = useMemo(() => {
    const all = availabilityQuery.data?.slots ?? [];
    const matching = all.filter((slot) => slot.mode === mode);
    return matching.length > 0 || all.length === 0 ? matching : all;
  }, [availabilityQuery.data, mode]);

  const fee = mode === "VIDEO" ? profile.onlineFee : profile.consultationFee;

  // ── Signature: the CTA morphs to the chosen time ───────────────────────
  const ctaLabel = selected
    ? `Book ${formatTime(selected)} · ${formatDate(date)}`
    : "Pick a time to continue";

  useEffect(() => {
    const element = ctaLabelRef.current;
    if (!element || !selected || prefersReducedMotion()) return;
    const context = gsap.context(() => {
      gsap.fromTo(
        element,
        { yPercent: 95, opacity: 0, rotateX: -78, scale: 0.94 },
        {
          yPercent: 0,
          opacity: 1,
          rotateX: 0,
          scale: 1,
          duration: 0.52,
          ease: "back.out(2)",
        }
      );
    }, element);
    return () => context.revert();
  }, [selected, date, mode]);

  const bookMutation = useMutation({
    mutationFn: () =>
      http.post<AppointmentListItem>("/appointments", {
        doctorId: profile.id,
        date,
        startTime: selected,
        mode,
        ...(mode === "IN_PERSON" && clinicId ? { clinicId } : {}),
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      }),
    onSuccess: (appointment) => {
      setConfirmOpen(false);
      setReason("");
      toast.success("Slot held", "Pay now to confirm the appointment.");
      router.push(`/appointments/${appointment.id}/pay`);
    },
    onError: (error) => {
      const code = getErrorCode(error);
      if (code === "SLOT_UNAVAILABLE") {
        setSelected(null);
        setConfirmOpen(false);
        void availabilityQuery.refetch();
        toast.error(
          "That slot was just taken",
          "Availability has been refreshed — pick another time."
        );
        return;
      }
      if (code === "UNAUTHENTICATED") {
        setConfirmOpen(false);
        router.push(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      if (code === "NOT_FOUND") {
        setConfirmOpen(false);
        toast.error("Doctor unavailable", "This profile may have changed. Refresh the page.");
        return;
      }
      toast.error("Booking failed", friendlyMessage(error));
    },
  });

  const openConfirm = () => {
    if (!selected) return;
    if (status === "anonymous") {
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    if (status === "loading") return;
    setConfirmOpen(true);
  };

  const modeOptions: Array<{ value: ConsultationMode; label: string; icon: typeof Video }> = [
    ...(supportsVideo
      ? [{ value: "VIDEO" as const, label: "Video", icon: Video }]
      : []),
    { value: "IN_PERSON" as const, label: "Clinic", icon: Building2 },
  ];

  return (
    <section aria-labelledby="booking-title" className="card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="label-eyebrow">Book a consultation</p>
          <h2 id="booking-title" className="mt-1 font-display text-xl font-semibold text-ink">
            Pick a slot
          </h2>
        </div>
        <p className="tabular flex items-center gap-1 rounded-pill border border-primary/25 bg-primary-soft px-3 py-1 font-mono text-sm font-semibold text-primary-ink">
          <IndianRupee className="h-3.5 w-3.5" aria-hidden="true" />
          {fee}
        </p>
      </div>

      {modeOptions.length > 1 ? (
        <div
          role="group"
          aria-label="Consultation mode"
          className="mt-4 inline-flex rounded-pill border border-line bg-surface-2 p-0.5"
        >
          {modeOptions.map((option) => {
            const Icon = option.icon;
            const active = mode === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => setMode(option.value)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-pill px-4 py-1.5 text-sm font-medium transition",
                  active ? "bg-primary text-white shadow-card" : "text-muted hover:text-ink"
                )}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {option.label}
              </button>
            );
          })}
        </div>
      ) : (
        <p className="mt-4 inline-flex items-center gap-1.5 rounded-pill border border-line bg-surface-2 px-3 py-1 text-xs text-muted">
          {mode === "VIDEO" ? <Video className="h-3.5 w-3.5" aria-hidden="true" /> : <Building2 className="h-3.5 w-3.5" aria-hidden="true" />}
          {MODE_LABEL[mode]}
        </p>
      )}

      {mode === "IN_PERSON" && profile.clinics.length > 1 ? (
        <div className="mt-4">
          <Select
            label="Clinic"
            options={profile.clinics.map((clinic) => ({
              value: clinic.id,
              label: `${clinic.name} · ${clinic.city}`,
            }))}
            value={clinicId}
            onChange={(event) => setClinicId(event.target.value)}
          />
        </div>
      ) : null}

      <div className="mt-5">
        <DateStrip
          value={date}
          range={rangeQuery.data}
          loading={rangeQuery.isPending}
          onChange={setDate}
        />
      </div>

      <div className="mt-5">
        <SlotGrid
          slots={slots}
          selected={selected}
          onSelect={setSelected}
          loading={availabilityQuery.isPending}
          date={`${date}-${mode}`}
        />
      </div>

      {availabilityQuery.isError ? (
        <p role="alert" className="mt-3 rounded-lg border border-accent/30 bg-accent-soft px-3 py-2 text-sm text-accent-ink">
          {friendlyMessage(availabilityQuery.error, "We couldn't load availability.")}
          <button
            type="button"
            onClick={() => void availabilityQuery.refetch()}
            className="ml-2 font-medium underline underline-offset-2"
          >
            Retry
          </button>
        </p>
      ) : null}

      <div className="mt-6 border-t border-line pt-5">
        <dl className="mb-4 space-y-1.5 text-sm">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted">Date</dt>
            <dd className="tabular font-medium text-ink">{formatDate(date)}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted">Time</dt>
            <dd className="tabular font-medium text-ink">
              {selected ? `${formatTime(selected)} IST` : "—"}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted">Mode</dt>
            <dd className="font-medium text-ink">{MODE_LABEL[mode]}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted">Fee</dt>
            <dd className="tabular font-medium text-ink">{formatInr(fee)}</dd>
          </div>
        </dl>

        {/* Signature CTA — the label morphs to the chosen slot. */}
        <div className="[perspective:700px]">
          <button
            type="button"
            onClick={openConfirm}
            disabled={!selected}
            className={cn(
              buttonClasses("primary", "lg", "h-14 w-full overflow-hidden"),
              !selected && "cursor-not-allowed opacity-60"
            )}
          >
            <span className="inline-flex overflow-hidden">
              <span ref={ctaLabelRef} className="cta-morph whitespace-nowrap">
                {ctaLabel}
              </span>
            </span>
            {selected ? <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
          </button>
        </div>

        <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
          <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
          Slots lock the moment you confirm. You can cancel or request a reschedule from the
          appointment page.
        </p>
      </div>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirm your booking"
        description="Check the details — you will pay on the next step."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmOpen(false)} disabled={bookMutation.isPending}>
              Keep editing
            </Button>
            <Button
              onClick={() => bookMutation.mutate()}
              loading={bookMutation.isPending}
              iconLeft={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
            >
              Hold this slot
            </Button>
          </>
        }
      >
        <dl className="divide-y divide-line rounded-card border border-line">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <dt className="text-sm text-muted">Doctor</dt>
            <dd className="text-sm font-medium text-ink">
              {profile.fullName} · {profile.specialization.name}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <dt className="text-sm text-muted">When</dt>
            <dd className="tabular text-sm font-medium text-ink">
              {formatDate(date)} · {selected ? formatTime(selected) : ""}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <dt className="text-sm text-muted">Mode</dt>
            <dd className="text-sm font-medium text-ink">{MODE_LABEL[mode]}</dd>
          </div>
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <dt className="text-sm text-muted">Fee</dt>
            <dd className="tabular text-sm font-medium text-ink">{formatInr(fee)}</dd>
          </div>
        </dl>

        <div className="mt-4">
          <Textarea
            label="Reason for the visit"
            placeholder="e.g. persistent fever for 4 days, followed by a sore throat"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={1000}
            hint="Shared with the doctor before your consultation (optional)."
          />
        </div>

        {bookMutation.isError && getErrorCode(bookMutation.error) !== "SLOT_UNAVAILABLE" ? (
          <p role="alert" className="mt-3 rounded-lg border border-accent/30 bg-accent-soft px-3 py-2 text-sm text-accent-ink">
            {friendlyMessage(bookMutation.error)}
          </p>
        ) : null}
      </Modal>
    </section>
  );
}
