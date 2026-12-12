"use client";

import { Printer, Stethoscope } from "lucide-react";
import type { AppointmentDetail } from "@/lib/types";
import { formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";

type Prescription = NonNullable<AppointmentDetail["prescription"]>;

/**
 * Printable prescription — the whole card is marked `no-print`-friendly and
 * the browser print styles live in globals.css.
 */
export function PrescriptionView({
  prescription,
  doctorLabel,
}: {
  prescription: Prescription;
  /** The appointment's doctor — the prescription DTO doesn't repeat it. */
  doctorLabel?: string;
}) {
  const created = prescription;

  return (
    <section aria-labelledby="prescription-title" className="overflow-hidden rounded-card border border-line">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-primary-soft px-5 py-4">
        <div>
          <p className="label-eyebrow">Prescription</p>
          <h2 id="prescription-title" className="font-display text-lg font-semibold text-ink">
            Rx · {formatDate(created.createdAt ?? new Date().toISOString())}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className={buttonClasses("secondary", "sm", "no-print")}
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          Print
        </button>
      </header>

      <div className="px-5 py-4">
        {prescription.diagnosis ? (
          <p className="text-sm">
            <span className="label-eyebrow">Diagnosis</span>
            <span className="mt-1 block text-ink">{prescription.diagnosis}</span>
          </p>
        ) : null}

        {prescription.medicines.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[34rem] border-collapse text-sm">
              <caption className="sr-only">Medicines prescribed</caption>
              <thead>
                <tr className="border-b border-line text-left">
                  <th scope="col" className="label-eyebrow py-2 pr-3">Medicine</th>
                  <th scope="col" className="label-eyebrow py-2 pr-3">Dosage</th>
                  <th scope="col" className="label-eyebrow py-2 pr-3">Frequency</th>
                  <th scope="col" className="label-eyebrow py-2 pr-3">Duration</th>
                </tr>
              </thead>
              <tbody>
                {prescription.medicines.map((medicine) => (
                  <tr key={medicine.id} className="border-b border-line/70 align-top">
                    <td className="py-2.5 pr-3 font-medium text-ink">{medicine.medicine}</td>
                    <td className="py-2.5 pr-3 text-muted">{medicine.dosage}</td>
                    <td className="py-2.5 pr-3 text-muted">{medicine.frequency}</td>
                    <td className="py-2.5 pr-3 text-muted">{medicine.duration}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-4 text-sm text-muted">No medicines were prescribed.</p>
        )}

        {prescription.notes ? (
          <p className="mt-4 text-sm leading-relaxed text-muted">
            <span className="label-eyebrow">Notes</span>
            <span className="mt-1 block">{prescription.notes}</span>
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          {prescription.followUp ? (
            <Badge variant="primary">
              Follow-up: {prescription.followUp}
              {prescription.followUpDate ? ` · ${formatDate(prescription.followUpDate)}` : ""}
            </Badge>
          ) : null}
          <Badge variant="outline">
            <Stethoscope className="h-3 w-3" aria-hidden="true" />
            {doctorLabel ?? "Prescriber on file"}
          </Badge>
        </div>
      </div>
    </section>
  );
}

/** Placeholder shown while a consultation is still in progress. */
export function NoPrescription() {
  return (
    <p className="rounded-card border border-dashed border-line bg-surface-2 px-4 py-6 text-center text-sm text-muted">
      No prescription yet. Once your consultation is completed the doctor&apos;s prescription
      appears here and in your records.
    </p>
  );
}
