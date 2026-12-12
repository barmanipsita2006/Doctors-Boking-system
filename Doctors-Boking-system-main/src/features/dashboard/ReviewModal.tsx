"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MessageSquare } from "lucide-react";
import { http } from "@/lib/api";
import { qk } from "@/lib/queryKeys";
import { friendlyMessage, getErrorCode } from "@/lib/errors";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Input";
import { RatingInput } from "@/components/ui/Rating";
import { useToast } from "@/components/ui/Toast";

export interface ReviewModalProps {
  open: boolean;
  appointmentId: string | null;
  doctorName: string;
  onClose: () => void;
}

/** `POST /reviews` — one review per COMPLETED appointment (API enforces). */
export function ReviewModal({ open, appointmentId, doctorName, onClose }: ReviewModalProps) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = useMutation({
    mutationFn: () =>
      http.post<{ id: string }>("/reviews", {
        appointmentId,
        rating,
        ...(comment.trim() ? { comment: comment.trim() } : {}),
      }),
    onSuccess: () => {
      toast.success("Review submitted", "Thanks — it helps other patients choose.");
      void queryClient.invalidateQueries({ queryKey: qk.dashboard });
      void queryClient.invalidateQueries({ queryKey: ["appointments"] });
      setRating(0);
      setComment("");
      setError(null);
      onClose();
    },
    onError: (err) => {
      if (getErrorCode(err) === "CONFLICT") {
        setError("You have already reviewed this consultation.");
        return;
      }
      setError(friendlyMessage(err, "We couldn't save that review."));
    },
  });

  const handleSubmit = () => {
    if (rating < 1 || rating > 5) {
      setError("Choose a rating between 1 and 5.");
      return;
    }
    setError(null);
    submit.mutate();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="How was your consultation?"
      description={doctorName ? `Your rating is public on ${doctorName}'s profile.` : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submit.isPending}>
            Not now
          </Button>
          <Button onClick={handleSubmit} loading={submit.isPending}>
            Submit review
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <p id="review-rating-label" className="text-sm font-medium text-ink">
            Your rating
          </p>
          <div className="mt-1.5">
            <RatingInput value={rating} onChange={setRating} name="Consultation rating" />
          </div>
        </div>

        <Textarea
          label="Comment"
          placeholder="What went well? What could be better?"
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          maxLength={1500}
          hint="Optional — 1,500 characters max."
        />

        <p className="flex items-start gap-2 rounded-lg border border-line bg-surface-2 px-3 py-2 text-xs text-muted">
          <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Reviews can only be left once per completed appointment and are recomputed into the
          doctor&apos;s aggregate rating.
        </p>

        {error ? (
          <p role="alert" className="rounded-lg border border-accent/30 bg-accent-soft px-3 py-2 text-sm text-accent-ink">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
