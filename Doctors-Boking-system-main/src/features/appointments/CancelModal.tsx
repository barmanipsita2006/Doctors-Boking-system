"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Input";

export interface CancelModalProps {
  open: boolean;
  appointmentLabel: string;
  onClose: () => void;
  /** `DELETE /appointments/:id` with `{ reason }`. */
  onConfirm: (reason: string) => void;
  pending: boolean;
  error?: string | null;
}

/** Patient cancellation — `DELETE /appointments/:id` with an optional reason. */
export function CancelModal({
  open,
  appointmentLabel,
  onClose,
  onConfirm,
  pending,
  error,
}: CancelModalProps) {
  const [reason, setReason] = useState("");

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Cancel this appointment?"
      description={appointmentLabel}
      closeOnBackdrop={false}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            Keep appointment
          </Button>
          <Button
            variant="danger"
            loading={pending}
            iconLeft={<Trash2 className="h-4 w-4" aria-hidden="true" />}
            onClick={() => onConfirm(reason.trim())}
          >
            Cancel appointment
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-sm leading-relaxed text-muted">
          Cancelling releases your slot immediately. If you have already paid, a refund is
          requested automatically and processed by the billing team.
        </p>
        <Textarea
          label="Reason"
          placeholder="e.g. I am travelling that day"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          maxLength={500}
          hint="Shared with the doctor (optional)."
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
