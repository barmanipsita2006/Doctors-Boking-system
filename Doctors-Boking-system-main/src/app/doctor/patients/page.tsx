"use client";

import { useMemo, useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowRight, Search, Users } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { http } from "@/lib/api";
import { Avatar } from "@/components/ui/Avatar";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Input } from "@/components/ui/Input";
import { formatDate } from "@/lib/format";
import type { AppointmentListResponse } from "@/lib/types";
import { dk } from "../lib/keys";
import { PageHeader } from "../components/PageHeader";
import { TableHead, TableSkeleton } from "../components/TableStates";

const PAGE_SIZE = 100;
/** Hard cap on pagination fan-out — the console only needs a patient index. */
const MAX_PAGES = 5;

const ACTIVE = new Set(["PENDING", "CONFIRMED", "RESCHEDULED"]);

export interface PatientRow {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  visits: number;
  lastVisit: string | null;
  upcoming: number;
  lastReason: string | null;
}

/** Patients are derived from the appointment ledger (the API has no
 *  doctor-facing patient index) — pages are fetched until the cap. */
async function loadPatients(): Promise<{ patients: PatientRow[]; scanned: number; total: number }> {
  const first = await http.get<AppointmentListResponse>("/appointments", {
    params: { page: 1, limit: PAGE_SIZE },
  });

  const pages = Math.min(first.pagination?.totalPages ?? 1, MAX_PAGES);
  const rest =
    pages > 1
      ? await Promise.all(
          Array.from({ length: pages - 1 }, (_, index) =>
            http.get<AppointmentListResponse>("/appointments", {
              params: { page: index + 2, limit: PAGE_SIZE },
            })
          )
        )
      : [];

  const rows = [...first.data, ...rest.flatMap((page) => page.data)];

  const map = new Map<string, PatientRow>();
  for (const row of rows) {
    const existing = map.get(row.patient.id);
    const active = ACTIVE.has(row.status);
    if (!existing) {
      map.set(row.patient.id, {
        id: row.patient.id,
        fullName: row.patient.fullName,
        email: row.patient.email,
        phone: row.patient.phone,
        visits: 1,
        lastVisit: row.date,
        upcoming: active && row.date ? 1 : 0,
        lastReason: row.reason,
      });
      continue;
    }
    existing.visits += 1;
    if (active) existing.upcoming += 1;
    if (row.date && (!existing.lastVisit || row.date > existing.lastVisit)) {
      existing.lastVisit = row.date;
      existing.lastReason = row.reason;
    }
    if (!existing.phone) existing.phone = row.patient.phone;
  }

  const patients = [...map.values()].sort((a, b) =>
    (b.lastVisit ?? "").localeCompare(a.lastVisit ?? "")
  );

  return { patients, scanned: rows.length, total: first.pagination?.total ?? rows.length };
}

export default function DoctorPatientsPage() {
  const [search, setSearch] = useState("");

  const query = useQuery({
    queryKey: dk.patients,
    queryFn: loadPatients,
    staleTime: 60_000,
  });

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const rows = query.data?.patients ?? [];
    if (!needle) return rows;
    return rows.filter(
      (row) =>
        row.fullName.toLowerCase().includes(needle) ||
        row.email.toLowerCase().includes(needle) ||
        (row.phone ?? "").includes(needle)
    );
  }, [query.data, search]);

  return (
    <>
      <PageHeader
        eyebrow="Care relationships"
        title="Patient panel"
        description="Everyone who has booked you, assembled from your appointment ledger. Open a record to review history, documents and AI summaries."
        actions={
          <div className="w-full sm:w-72">
            <Input
              label="Search patients"
              labelHidden
              placeholder="Search by name, phone or email"
              iconLeft={<Search className="h-4 w-4" aria-hidden="true" />}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        }
      />

      <div className="doc-panel overflow-hidden">
        <div className="doc-panel-head">
          <p className="label-eyebrow">
            {query.data ? `${filtered.length} shown` : "Loading index"}
          </p>
          {query.data ? (
            <p className="font-mono text-[0.63rem] uppercase tracking-[0.14em] text-muted">
              from {query.data.total} appointments
            </p>
          ) : null}
        </div>

        {query.isLoading ? (
          <TableSkeleton rows={6} cols={4} />
        ) : query.isError ? (
          <div className="p-4">
            <ErrorState error={query.error} onRetry={() => query.refetch()} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={<Users className="h-6 w-6" aria-hidden="true" />}
              title={search ? "No patient matches that search" : "No patients yet"}
              description={
                search
                  ? "Try a name, a phone number or part of an email address."
                  : "Patients appear here as soon as they book their first appointment with you."
              }
            />
          </div>
        ) : (
          <div className="doc-scroll">
            <table className="doc-table">
              <TableHead columns={["Patient", "Contact", "Visits", "Last seen", ""]} />
              <tbody>
                {filtered.map((patient, index) => (
                  <tr
                    key={patient.id}
                    className="doc-rise"
                    style={{ "--i": Math.min(index, 12) } as CSSProperties}
                  >
                    <td>
                      <div className="flex items-center gap-2.5">
                        <Avatar name={patient.fullName} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-ink">{patient.fullName}</p>
                          <p className="truncate text-xs text-muted">
                            {patient.lastReason ?? "No reason recorded"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td>
                      <p className="truncate text-sm text-ink">{patient.email}</p>
                      <p className="doc-num truncate text-xs text-muted">{patient.phone ?? "—"}</p>
                    </td>
                    <td className="doc-num whitespace-nowrap">
                      {patient.visits}
                      {patient.upcoming > 0 ? (
                        <span className="ml-1.5 inline-block rounded-pill border border-marigold/40 bg-marigold-soft px-1.5 py-0.5 text-[0.65rem] font-medium text-marigold-ink">
                          {patient.upcoming} upcoming
                        </span>
                      ) : null}
                    </td>
                    <td className="doc-num whitespace-nowrap text-sm text-muted">
                      {patient.lastVisit ? formatDate(patient.lastVisit) : "—"}
                    </td>
                    <td className="text-right">
                      <Link
                        href={`/doctor/patients/${patient.id}`}
                        className="inline-flex items-center gap-1 text-sm font-medium text-primary-ink hover:underline"
                        aria-label={`Open the record for ${patient.fullName}`}
                      >
                        Record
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

      {query.data && query.data.scanned < query.data.total ? (
        <p className="mt-3 text-center font-mono text-[0.65rem] uppercase tracking-[0.14em] text-muted">
          Index built from the {query.data.scanned} most recent appointments
        </p>
      ) : null}
    </>
  );
}
