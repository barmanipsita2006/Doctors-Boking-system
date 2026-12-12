"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/lib/cn";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
  /** Type-to-confirm guard for irreversible actions (e.g. maintenance mode). */
  requireText?: string;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/**
 * Confirmation dialog (spring entrance via the shared Modal). Destructive
 * variants get a coral panel, no backdrop-dismiss, and optionally a
 * type-to-confirm field so nobody trips it by accident.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "default",
  requireText,
  loading = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const [typed, setTyped] = useState("");
  const danger = tone === "danger";

  useEffect(() => {
    if (open) setTyped("");
  }, [open]);

  const guardOk = !requireText || typed.trim().toUpperCase() === requireText.toUpperCase();

  return (
    <Modal
      open={open}
      onClose={loading ? () => undefined : onClose}
      title={title}
      size="sm"
      closeOnBackdrop={!danger}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={danger ? "danger" : "primary"}
            onClick={onConfirm}
            loading={loading}
            disabled={!guardOk}
            className={cn(danger && "ops-danger-ring")}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div
          className={cn(
            "flex gap-3 rounded-card border px-4 py-3",
            danger ? "ops-danger-panel border-accent/40" : "border-line bg-surface-2"
          )}
        >
          <span
            className={cn(
              "mt-0.5 shrink-0",
              danger ? "text-accent-ink" : "text-marigold-ink"
            )}
            aria-hidden="true"
          >
            {danger ? <ShieldAlert className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
          </span>
          <div className="min-w-0 text-sm leading-relaxed text-ink">{description}</div>
        </div>

        {requireText ? (
          <Input
            label={`Type “${requireText}” to confirm`}
            required
            value={typed}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => setTyped(event.target.value)}
            hint="Case-insensitive. The action stays disabled until it matches."
          />
        ) : null}
      </div>
    </Modal>
  );
}
