"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Printer, FileSignature } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { http } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatDate, formatTime } from "@/lib/format";
import type { PrescriptionDetailRaw } from "../../types";
import { dk } from "../../lib/keys";
import { normalizePrescriptionDetail } from "../../lib/normalize";
import { LinkButton } from "../../components/LinkButton";

export default function PrescriptionDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const query = useQuery({
    queryKey: dk.prescription(id),
    queryFn: () => http.get<PrescriptionDetailRaw>(`/prescriptions/${id}`),
    select: normalizePrescriptionDetail,
  });

  if (query.isLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Skeleton className="h-10 w-56 rounded" />
        <Skeleton className="h-[32rem] w-full rounded-card" />
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <div className="mx-auto max-w-xl">
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
        <div className="mt-4 text-center">
          <LinkButton href="/doctor/prescriptions" variant="quiet">
            Back to archive
          </LinkButton>
        </div>
      </div>
    );
  }

  const rx = query.data;
  const issued = rx.appointmentLabel
    ? rx.appointmentLabel
    : rx.appointmentDate
      ? `${formatDate(rx.appointmentDate)}${rx.appointmentTime ? ` · ${formatTime(rx.appointmentTime)}` : ""}`
      : null;

  return (
    <>
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/doctor/prescriptions"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Prescription archive
        </Link>
        <div className="flex gap-2">
          {rx.appointmentId ? (
            <LinkButton href={`/doctor/appointments/${rx.appointmentId}`} variant="secondary" size="sm">
              Open appointment
            </LinkButton>
          ) : null}
          <Button
            size="sm"
            onClick={() => window.print()}
            iconLeft={<Printer className="h-4 w-4" aria-hidden="true" />}
          >
            Print
          </Button>
        </div>
      </div>

      <article className="doc-rx" aria-label={`Prescription for ${rx.patientName}`}>
        <header className="doc-rx-head">
          <div>
            <p className="font-display text-xl font-bold tracking-tight text-ink">
              Dr. {rx.doctorName}
            </p>
            <p className="mt-0.5 text-sm text-muted">
              {rx.doctorQualification}
              {rx.specialization ? ` · ${rx.specialization}` : ""}
            </p>
            <p className="mt-0.5 font-mono text-[0.65rem] uppercase tracking-[0.16em] text-muted">
              MediAI verified practitioner
            </p>
          </div>
          <div className="text-right">
            <p className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary-ink">
              <FileSignature className="h-5 w-5" aria-hidden="true" />
            </p>
            <p className="doc-num mt-2 text-xs text-muted">
              Issued {formatDate(rx.createdAt.slice(0, 10))}
            </p>
            <p className="doc-num font-mono text-[0.65rem] uppercase tracking-[0.14em] text-muted">
              Rx · {rx.id.slice(0, 8)}
            </p>
          </div>
        </header>

        <div className="doc-rx-parties">
          <div>
            <p className="label-eyebrow">Patient</p>
            <p className="mt-1 text-base font-semibold text-ink">{rx.patientName}</p>
            {issued ? (
              <p className="doc-num mt-1 text-sm text-muted">Visit: {issued}</p>
            ) : null}
            {rx.appointmentReason ? (
              <p className="mt-1 text-sm text-muted">Complaint: {rx.appointmentReason}</p>
            ) : null}
          </div>
          <div>
            <p className="label-eyebrow">Prescriber</p>
            <p className="mt-1 text-base font-semibold text-ink">Dr. {rx.doctorName}</p>
            <p className="mt-1 text-sm text-muted">
              {rx.specialization || "General practice"}
              {rx.doctorQualification ? ` · ${rx.doctorQualification}` : ""}
            </p>
          </div>
        </div>

        {rx.diagnosis ? (
          <section className="border-b border-dashed border-line py-4">
            <p className="label-eyebrow">Diagnosis</p>
            <p className="mt-1.5 text-[0.95rem] leading-relaxed text-ink">{rx.diagnosis}</p>
          </section>
        ) : null}

        <table className="doc-rx-table">
          <caption className="sr-only">Medicines prescribed</caption>
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Medicine</th>
              <th scope="col">Dosage</th>
              <th scope="col">Frequency</th>
              <th scope="col">Duration</th>
            </tr>
          </thead>
          <tbody>
            {rx.medicines.map((medicine, index) => (
              <tr key={medicine.id ?? `${medicine.medicine}-${index}`}>
                <td className="doc-num text-muted">{index + 1}</td>
                <td className="font-medium text-ink">{medicine.medicine}</td>
                <td className="text-ink">{medicine.dosage}</td>
                <td className="text-ink">{medicine.frequency}</td>
                <td className="doc-num text-ink">{medicine.duration}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-3 space-y-2">
          {rx.medicines.some((medicine) => medicine.instructions) ? (
            <div>
              <p className="label-eyebrow">Instructions</p>
              <ul className="mt-1.5 space-y-1">
                {rx.medicines
                  .filter((medicine) => medicine.instructions)
                  .map((medicine, index) => (
                    <li key={`inst-${index}`} className="text-sm leading-relaxed text-ink">
                      <span className="font-medium">{medicine.medicine}:</span>{" "}
                      {medicine.instructions}
                    </li>
                  ))}
              </ul>
            </div>
          ) : null}

          {rx.notes ? (
            <div>
              <p className="label-eyebrow">Notes</p>
              <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-ink">
                {rx.notes}
              </p>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-8 pt-1">
            {rx.followUp ? (
              <div>
                <p className="label-eyebrow">Follow-up</p>
                <p className="mt-1 text-sm text-ink">{rx.followUp}</p>
              </div>
            ) : null}
            {rx.followUpDate ? (
              <div>
                <p className="label-eyebrow">Review on</p>
                <p className="doc-num mt-1 text-sm text-ink">{formatDate(rx.followUpDate)}</p>
              </div>
            ) : null}
          </div>
        </div>

        <div className="doc-rx-sign">
          <div className="doc-rx-sign-line">
            <p className="text-sm font-semibold text-ink">Dr. {rx.doctorName}</p>
            <p className="font-mono text-[0.6rem] uppercase tracking-[0.16em] text-muted">
              Signature
            </p>
          </div>
        </div>

        <p className="mt-6 border-t border-line pt-3 text-center font-mono text-[0.6rem] uppercase tracking-[0.16em] text-muted">
          Generated by MediAI · verify authenticity against the issuing clinic
        </p>
      </article>
    </>
  );
}
