"use client";
import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowRight, FileSignature, FileText, Search } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { http } from "@/lib/api";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { formatDate, formatTime } from "@/lib/format";
import type { PrescriptionListRaw } from "../types";
import { buildPatientNameIndex, fetchAppointmentLedger } from "../lib/appointments";
import { dk } from "../lib/keys";
import { normalizePrescriptionListRow } from "../lib/normalize";
import { PageHeader } from "../components/PageHeader";
import { LinkButton } from "../components/LinkButton";
import { TableHead, TableSkeleton } from "../components/TableStates";

export default function PrescriptionsPage() {
  const [search, setSearch] = useState("");

  const query = useQuery({
    queryKey: dk.prescriptions,
    queryFn: async () => {
      // `GET /prescriptions` omits the patient, so names are joined in from
      // the appointment ledger. The ledger is a nice-to-have: if it fails the
      // archive still renders (names fall back rather than the whole query).
      const [raws, ledger] = await Promise.all([
        http.get<PrescriptionListRaw[]>("/prescriptions"),
        fetchAppointmentLedger().catch(() => []),
      ]);
      const names = buildPatientNameIndex(ledger);
      return raws.map((raw) =>
        normalizePrescriptionListRow(raw, raw.appointmentId ? names.get(raw.appointmentId) : undefined)
      );
    },
    staleTime: 30_000,
  });

  const rows = query.data ?? [];
  const needle = search.trim().toLowerCase();
  const filtered = needle
    ? rows.filter(
        (row) =>
          row.patientName.toLowerCase().includes(needle) ||
          (row.diagnosis ?? "").toLowerCase().includes(needle) ||
          row.medicines.some((medicine) => medicine.medicine.toLowerCase().includes(needle))
      )
    : rows;

  return (
    <>
      <PageHeader
        eyebrow="Clinical output"
        title="Prescription archive"
        description="Everything you have issued. Each one is printable and was attached to a completed visit."
        actions={
          <div className="w-full sm:w-72">
            <Input
              label="Search prescriptions"
              labelHidden
              placeholder="Search patient, diagnosis or medicine"
              iconLeft={<Search className="h-4 w-4" aria-hidden="true" />}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        }
      />

      <div className="doc-panel overflow-hidden">
        <div className="doc-panel-head">
          <p className="label-eyebrow">{query.data ? `${filtered.length} shown` : "Loading"}</p>
          <LinkButton href="/doctor/appointments" variant="quiet" size="sm">
            Start from an appointment
          </LinkButton>
        </div>

        {query.isLoading ? (
          <TableSkeleton rows={5} cols={5} />
        ) : query.isError ? (
          <div className="p-4">
            <ErrorState error={query.error} onRetry={() => query.refetch()} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={<FileSignature className="h-6 w-6" aria-hidden="true" />}
              title={needle ? "Nothing matches that search" : "No prescriptions yet"}
              description={
                needle
                  ? "Try a patient name, a diagnosis or a medicine."
                  : "Open a confirmed appointment and choose “Write prescription” — issuing it completes the visit."
              }
            />
          </div>
        ) : (
          <div className="doc-scroll">
            <table className="doc-table">
              <TableHead columns={["Issued", "Patient", "Diagnosis", "Medicines", "Visit", ""]} />
              <tbody>
                {filtered.map((row, index) => (
                  <tr
                    key={row.id}
                    className="doc-rise"
                    style={{ "--i": Math.min(index, 12) } as CSSProperties}
                  >
                    <td className="whitespace-nowrap">
                      <span className="doc-num text-sm text-ink">{formatDate(row.createdAt.slice(0, 10))}</span>
                    </td>
                    <td className="whitespace-nowrap font-medium text-ink">{row.patientName}</td>
                    <td className="max-w-[16rem]">
                      <p className="clamp-2 text-sm text-ink">{row.diagnosis ?? "No diagnosis recorded"}</p>
                    </td>
                    <td className="doc-num whitespace-nowrap">{row.medicines.length}</td>
                    <td className="whitespace-nowrap">
                      {row.appointment ? (
                        <>
                          <span className="doc-num text-sm text-ink">
                            {formatDate(row.appointment.date)}
                          </span>
                          <span className="doc-num ml-1.5 text-xs text-muted">
                            {formatTime(row.appointment.startTime)}
                          </span>
                          <Badge variant="neutral" className="ml-2">
                            {row.appointment.status}
                          </Badge>
                        </>
                      ) : (
                        <span className="text-xs text-muted">—</span>
                      )}
                    </td>
                    <td className="text-right">
                      <Link
                        href={`/doctor/prescriptions/${row.id}`}
                        className="inline-flex items-center gap-1 text-sm font-medium text-primary-ink hover:underline"
                        aria-label={`Open prescription for ${row.patientName}`}
                      >
                        Open
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {rows.length > 0 && !query.isLoading && !query.isError ? (
        <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted">
          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          Showing your 50 most recent prescriptions
        </p>
      ) : null}
    </>
  );
}
