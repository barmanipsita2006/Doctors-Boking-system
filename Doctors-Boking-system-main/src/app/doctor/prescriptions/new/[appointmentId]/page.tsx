"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, FileSignature, Plus, Trash2 } from "lucide-react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createPrescriptionSchema } from "@mediai/validation";
import { http } from "@/lib/api";
import { getErrorCode, friendlyMessage } from "@/lib/errors";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { Avatar } from "@/components/ui/Avatar";
import { useToast } from "@/components/ui/Toast";
import { formatDate, formatTime } from "@/lib/format";
import type {
  AppointmentDetailRaw,
  MedicineDraft,
  MedicineRow,
  PrescriptionDetailRaw,
} from "../../../types";
import { dk } from "../../../lib/keys";
import { normalizeAppointmentDetail, normalizePrescriptionDetail } from "../../../lib/normalize";
import { PageHeader } from "../../../components/PageHeader";
import { StatusBadge } from "../../../components/StatusBadge";
import { LinkButton } from "../../../components/LinkButton";

const EMPTY: MedicineDraft = {
  medicine: "",
  dosage: "",
  frequency: "",
  duration: "",
  instructions: "",
};

function newRow(): MedicineRow {
  return { ...EMPTY, id: `med-${Date.now()}-${Math.random().toString(36).slice(2, 7)}` };
}

const COLUMNS = [
  { key: "medicine", label: "Medicine", placeholder: "Amoxicillin 500mg" },
  { key: "dosage", label: "Dosage", placeholder: "1 capsule" },
  { key: "frequency", label: "Frequency", placeholder: "Three times daily" },
  { key: "duration", label: "Duration", placeholder: "5 days" },
] as const;

export default function NewPrescriptionPage() {
  const params = useParams<{ appointmentId: string }>();
  const appointmentId = params.appointmentId;
  const router = useRouter();
  const toast = useToast();

  const [rows, setRows] = useState<MedicineRow[]>([newRow()]);
  const [diagnosis, setDiagnosis] = useState("");
  const [notes, setNotes] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const appointment = useQuery({
    queryKey: dk.appointment(appointmentId),
    queryFn: () => http.get<AppointmentDetailRaw>(`/appointments/${appointmentId}`),
    select: normalizeAppointmentDetail,
  });

  const updateRow = (id: string, patch: Partial<MedicineDraft>) =>
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));

  const submit = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      http.post<PrescriptionDetailRaw>("/prescriptions", payload),
    onSuccess: (created) => {
      const detail = normalizePrescriptionDetail(created);
      toast.success("Prescription issued", "The appointment is now marked completed.");
      router.replace(`/doctor/prescriptions/${detail.id}`);
    },
    onError: (error) => {
      const code = getErrorCode(error);
      setFormError(
        code === "CONFLICT"
          ? "This visit already has a prescription, or it is not in a prescribable state. Go back to the appointment to check."
          : friendlyMessage(error)
      );
    },
  });

  const onSubmit = () => {
    const payload = {
      ...(diagnosis.trim() ? { diagnosis: diagnosis.trim() } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
      ...(followUp.trim() ? { followUp: followUp.trim() } : {}),
      ...(followUpDate ? { followUpDate } : {}),
      medicines: rows.map((row) => ({
        medicine: row.medicine.trim(),
        dosage: row.dosage.trim(),
        frequency: row.frequency.trim(),
        duration: row.duration.trim(),
        ...(row.instructions.trim() ? { instructions: row.instructions.trim() } : {}),
      })),
    };

    const parsed = createPrescriptionSchema.safeParse(payload);
    if (!parsed.success) {
      const errors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const [root, index, field] = issue.path;
        const key =
          root === "medicines" && typeof index === "number" && typeof field === "string"
            ? `${index}.${field}`
            : String(root);
        if (!errors[key]) errors[key] = issue.message;
      }
      setFieldErrors(errors);
      setFormError("Check the highlighted medicine rows and try again.");
      return;
    }

    setFieldErrors({});
    setFormError(null);
    submit.mutate({ appointmentId, ...parsed.data });
  };

  if (appointment.isLoading) {
    return (
      <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-4">
          <Skeleton className="h-24 w-full rounded-card" />
          <Skeleton className="h-72 w-full rounded-card" />
        </div>
        <Skeleton className="h-48 w-full rounded-card" />
      </div>
    );
  }

  if (appointment.isError || !appointment.data) {
    return (
      <div className="mx-auto max-w-xl">
        <ErrorState error={appointment.error} onRetry={() => appointment.refetch()} />
        <div className="mt-4 text-center">
          <LinkButton href="/doctor/appointments" variant="quiet">
            Back to appointments
          </LinkButton>
        </div>
      </div>
    );
  }

  const visit = appointment.data;
  const prescribable = visit.status === "CONFIRMED" || visit.status === "COMPLETED";

  return (
    <>
      <div className="mb-4">
        <Link
          href={`/doctor/appointments/${appointmentId}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to appointment
        </Link>
      </div>

      <PageHeader
        eyebrow={`${formatDate(visit.date)} · ${formatTime(visit.startTime)}`}
        title="Write prescription"
        description="Issuing a prescription completes the visit. Everything printed below is exactly what the patient receives."
      />

      {!prescribable ? (
        <div role="alert" className="mb-5 rounded-card border border-marigold/40 bg-marigold-soft px-4 py-3">
          <p className="text-sm font-semibold text-marigold-ink">
            This appointment is {visit.status.toLowerCase()}
          </p>
          <p className="mt-0.5 text-sm leading-relaxed text-muted">
            The server only accepts prescriptions for confirmed or completed visits. Confirm the
            appointment first if it is still awaiting your decision.
          </p>
          <LinkButton
            href={`/doctor/appointments/${appointmentId}`}
            variant="secondary"
            size="sm"
            className="mt-3"
          >
            Open appointment
          </LinkButton>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
        <form
          className="doc-panel overflow-hidden"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          <div className="doc-panel-head">
            <h2 className="font-display text-base font-semibold text-ink">Clinical details</h2>
            <span className="font-mono text-[0.62rem] uppercase tracking-[0.16em] text-muted">
              required fields marked *
            </span>
          </div>

          <div className="space-y-5 p-4">
            <Input
              label="Diagnosis"
              value={diagnosis}
              onChange={(event) => setDiagnosis(event.target.value)}
              error={fieldErrors.diagnosis ?? null}
              maxLength={500}
              placeholder="Acute pharyngitis"
            />
            <Textarea
              label="Clinical notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              error={fieldErrors.notes ?? null}
              maxLength={3000}
              placeholder="Assessment, advice, red-flag symptoms to watch for…"
            />

            <fieldset className="border-t border-line pt-4">
              <legend className="sr-only">Medicines</legend>
              <div className="mb-3 flex items-center justify-between gap-3">
                <p className="label-eyebrow">Medicines *</p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setRows((current) => [...current, newRow()])}
                  iconLeft={<Plus className="h-4 w-4" aria-hidden="true" />}
                >
                  Add medicine
                </Button>
              </div>

              <div className="space-y-4">
                {rows.map((row, index) => (
                  <div
                    key={row.id}
                    className="doc-rise rounded-xl border border-line bg-surface-2/40 p-3.5"
                    style={{ "--i": index } as CSSProperties}
                  >
                    <div className="mb-2.5 flex items-center justify-between gap-3">
                      <p className="font-mono text-[0.63rem] uppercase tracking-[0.16em] text-muted">
                        Row {index + 1}
                      </p>
                      {rows.length > 1 ? (
                        <button
                          type="button"
                          onClick={() =>
                            setRows((current) => current.filter((item) => item.id !== row.id))
                          }
                          aria-label={`Remove medicine row ${index + 1}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-muted transition hover:border-accent/50 hover:text-accent-ink"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      {COLUMNS.map((column) => (
                        <Input
                          key={column.key}
                          label={column.label}
                          value={row[column.key]}
                          placeholder={column.placeholder}
                          error={fieldErrors[`${index}.${column.key}`] ?? null}
                          onChange={(event) =>
                            updateRow(row.id, {
                              [column.key]: event.target.value,
                            } as Partial<MedicineDraft>)
                          }
                        />
                      ))}
                    </div>
                    <div className="mt-3">
                      <Input
                        label="Instructions"
                        hint="Optional — e.g. “take after food”"
                        value={row.instructions}
                        placeholder="Take after food"
                        error={fieldErrors[`${index}.instructions`] ?? null}
                        onChange={(event) => updateRow(row.id, { instructions: event.target.value })}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </fieldset>

            <div className="grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
              <Input
                label="Follow-up"
                hint="Optional"
                value={followUp}
                placeholder="Review in 7 days"
                error={fieldErrors.followUp ?? null}
                onChange={(event) => setFollowUp(event.target.value)}
                maxLength={300}
              />
              <Input
                label="Follow-up date"
                type="date"
                hint="Optional"
                value={followUpDate}
                error={fieldErrors.followUpDate ?? null}
                onChange={(event) => setFollowUpDate(event.target.value)}
              />
            </div>

            {formError ? (
              <div role="alert" className="rounded-lg border border-accent/40 bg-accent-soft px-3.5 py-3 text-sm font-medium text-accent-ink">
                {formError}
              </div>
            ) : null}
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-line px-4 py-3.5 sm:flex-row sm:justify-end">
            <LinkButton href={`/doctor/appointments/${appointmentId}`} variant="quiet">
              Cancel
            </LinkButton>
            <Button
              type="submit"
              loading={submit.isPending}
              disabled={!prescribable}
              iconLeft={<FileSignature className="h-4 w-4" aria-hidden="true" />}
            >
              Issue prescription
            </Button>
          </div>
        </form>

        <aside className="doc-panel h-fit" aria-label="Visit context">
          <div className="doc-panel-head">
            <h2 className="font-display text-base font-semibold text-ink">Visit context</h2>
          </div>
          <div className="space-y-4 p-4">
            <div className="flex items-center gap-3">
              <Avatar name={visit.patient.fullName} size="md" meaningful />
              <div className="min-w-0">
                <p className="truncate font-medium text-ink">{visit.patient.fullName}</p>
                <p className="truncate text-xs text-muted">
                  {visit.patient.gender ?? "—"}
                  {visit.patient.age !== null ? ` · ${visit.patient.age} yrs` : ""}
                </p>
              </div>
            </div>
            <dl className="space-y-2.5 text-sm">
              <div>
                <dt className="label-eyebrow">Date</dt>
                <dd className="doc-num mt-1 text-ink">
                  {formatDate(visit.date)} · {formatTime(visit.startTime)}
                </dd>
              </div>
              <div>
                <dt className="label-eyebrow">Reason</dt>
                <dd className="mt-1 text-ink">{visit.reason ?? "—"}</dd>
              </div>
              <div>
                <dt className="label-eyebrow">Status</dt>
                <dd className="mt-1.5">
                  <StatusBadge status={visit.status} />
                </dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </>
  );
}
