"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CalendarClock } from "lucide-react";
import { http } from "@/lib/api";
import { qk } from "@/lib/queryKeys";
import { getErrorCode, friendlyMessage } from "@/lib/errors";
import { todayIso, formatDate, formatTime } from "@/lib/format";
import type { AvailabilityDay, AvailabilityResponse } from "@/lib/types";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { DateStrip } from "@/features/booking/DateStrip";
import { SlotGrid } from "@/features/booking/SlotGrid";

const RANGE_DAYS = 14;

export interface RescheduleModalProps {
  open: boolean;
  appointmentId: string;
  doctorId: string;
  currentLabel: string;
  onClose: () => void;
  onDone: () => void;
}

/**
 * Patient reschedule request — `POST /appointments/:id/reschedule`.
 * The doctor's original slot stays held until they approve (docs/API.md).
 */
export function RescheduleModal({
  open,
  appointmentId,
  doctorId,
  currentLabel,
  onClose,
  onDone,
}: RescheduleModalProps) {
  const toast = useToast();
  const [date, setDate] = useState(todayIso());
  const [selected, setSelected] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSelected(null);
      setError(null);
      setDate(todayIso());
    }
  }, [open]);

  const rangeQuery = useQuery({
    queryKey: qk.doctors.range(doctorId, todayIso(), RANGE_DAYS),
    queryFn: () =>
      http.get<AvailabilityDay[]>(`/doctors/${doctorId}/availability/range`, {
        params: { from: todayIso(), days: RANGE_DAYS },
      }),
    enabled: open,
    staleTime: 60_000,
    retry: 0,
  });

  const availabilityQuery = useQuery({
    queryKey: qk.doctors.availability(doctorId, date, "IN_PERSON"),
    queryFn: () =>
      http.get<AvailabilityResponse>(`/doctors/${doctorId}/availability`, {
        params: { date },
      }),
    enabled: open,
  });

  const request = useMutation({
    mutationFn: () =>
      http.post<unknown>(`/appointments/${appointmentId}/reschedule`, {
        date,
        startTime: selected,
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      }),
    onSuccess: () => {
      toast.success("Reschedule requested", "The doctor will approve or suggest another time.");
      setError(null);
      onDone();
      onClose();
    },
    onError: (err) => {
      const code = getErrorCode(err);
      if (code === "SLOT_UNAVAILABLE") {
        setSelected(null);
        void availabilityQuery.refetch();
        setError("That time was just taken — pick another slot.");
        return;
      }
      if (code === "INVALID_TRANSITION") {
        setError("This appointment can no longer be rescheduled.");
        return;
      }
      setError(friendlyMessage(err, "We couldn't send the request."));
    },
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Request a new time"
      description={`Currently ${currentLabel}. Your original slot stays held until the doctor responds.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={request.isPending}>
            Cancel
          </Button>
          <Button
            loading={request.isPending}
            disabled={!selected}
            iconLeft={<CalendarClock className="h-4 w-4" aria-hidden="true" />}
            onClick={() => request.mutate()}
          >
            Send request
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <DateStrip
          value={date}
          days={RANGE_DAYS}
          range={rangeQuery.data}
          loading={rangeQuery.isPending}
          onChange={setDate}
        />

        <SlotGrid
          slots={availabilityQuery.data?.slots ?? []}
          selected={selected}
          onSelect={setSelected}
          loading={availabilityQuery.isPending}
          date={`reschedule-${date}`}
        />

        {selected ? (
          <p aria-live="polite" className="tabular rounded-card border border-primary/25 bg-primary-soft px-4 py-3 text-sm text-primary-ink">
            Requesting {formatDate(date)} at {formatTime(selected)}
          </p>
        ) : null}

        <Textarea
          label="Reason"
          placeholder="e.g. I have a conflict at that time"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          maxLength={500}
          hint="Optional."
        />

        {error ? (
          <p role="alert" className="rounded-lg border border-accent/30 bg-accent-soft px-3 py-2 text-sm text-accent-ink">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
