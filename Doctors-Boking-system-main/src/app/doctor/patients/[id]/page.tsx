"use client";

import { useMemo, useState, type CSSProperties } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Download,
  FileText,
  FileWarning,
  Loader2,
  Sparkles,
} from "lucide-react";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { http } from "@/lib/api";
import { friendlyMessage } from "@/lib/errors";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { formatDate, formatFileSize, formatTime } from "@/lib/format";
import type { AppointmentListResponse, MedicalDocument } from "@/lib/types";
import type { DocumentSummaryResult } from "../../types";
import { dk } from "../../lib/keys";
import { downloadBlob } from "../../lib/utils";
import { PageHeader } from "../../components/PageHeader";
import { StatusBadge } from "../../components/StatusBadge";
import { TableHead, TableSkeleton } from "../../components/TableStates";

const PAGE_SIZE = 100;
const MAX_PAGES = 5;

async function loadPatientHistory(patientId: string) {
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
  const mine = rows.filter((row) => row.patient.id === patientId);
  return {
    rows: mine.sort((a, b) => b.date.localeCompare(a.date)),
    patient: mine[0]?.patient ?? null,
    scanned: rows.length,
    total: first.pagination?.total ?? rows.length,
  };
}

export default function PatientRecordPage() {
  const params = useParams<{ id: string }>();
  const patientId = params.id;
  const queryClient = useQueryClient();
  const toast = useToast();
  const [busyDoc, setBusyDoc] = useState<string | null>(null);
  const [openSummary, setOpenSummary] = useState<string | null>(null);

  const history = useQuery({
    queryKey: dk.patient(patientId),
    queryFn: () => loadPatientHistory(patientId),
    staleTime: 30_000,
  });

  const documents = useQuery({
    queryKey: dk.documents(patientId),
    queryFn: () => http.get<MedicalDocument[]>("/medical-records/documents", {
      params: { patientId },
    }),
  });

  const summarize = useMutation({
    mutationFn: (documentId: string) =>
      http.post<DocumentSummaryResult>(`/medical-records/documents/${documentId}/summarize`),
    onSuccess: (result, documentId) => {
      void queryClient.invalidateQueries({ queryKey: dk.documents(patientId) });
      setOpenSummary(documentId);
      toast.success(result.cached ? "Stored summary" : "Summary generated");
    },
    onError: (error) => toast.error("Couldn't summarise", friendlyMessage(error)),
  });

  const download = async (document: MedicalDocument) => {
    setBusyDoc(document.id);
    try {
      await downloadBlob(
        `/api/v1/medical-records/documents/${document.id}/download`,
        document.originalName
      );
    } catch (error) {
      toast.error("Download failed", error instanceof Error ? error.message : undefined);
    } finally {
      setBusyDoc(null);
    }
  };

  const patient = history.data?.patient ?? null;
  const rows = history.data?.rows ?? [];
  const docs = documents.data ?? [];
  const totals = useMemo(
    () => ({
      upcoming: rows.filter((row) => ["PENDING", "CONFIRMED", "RESCHEDULED"].includes(row.status))
        .length,
      completed: rows.filter((row) => row.status === "COMPLETED").length,
    }),
    [rows]
  );

  return (
    <>
      <div className="mb-4">
        <Link
          href="/doctor/patients"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Patient panel
        </Link>
      </div>

      <PageHeader
        eyebrow="Patient record"
        title={patient?.fullName ?? "Loading record…"}
        description={
          patient
            ? `${patient.email}${patient.phone ? ` · ${patient.phone}` : ""}`
            : "Identity and history are derived from your shared appointment ledger."
        }
        actions={
          history.data ? (
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">
                <span className="doc-num">{rows.length}</span> visits
              </Badge>
              <Badge variant="primary">
                <span className="doc-num">{totals.completed}</span> completed
              </Badge>
              <Badge variant="marigold">
                <span className="doc-num">{totals.upcoming}</span> active
              </Badge>
            </div>
          ) : null
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        {/* History */}
        <section className="doc-panel overflow-hidden" aria-labelledby="history-title">
          <div className="doc-panel-head">
            <h3 id="history-title" className="font-display text-base font-semibold text-ink">
              Appointment history
            </h3>
            <Link
              href="/doctor/appointments"
              className="text-sm font-medium text-primary-ink hover:underline"
            >
              Open desk
            </Link>
          </div>

          {history.isLoading ? (
            <TableSkeleton rows={5} cols={4} />
          ) : history.isError ? (
            <div className="p-4">
              <ErrorState error={history.error} onRetry={() => history.refetch()} />
            </div>
          ) : rows.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={<FileWarning className="h-6 w-6" aria-hidden="true" />}
                title="No shared appointments found"
                description={
                  history.data && history.data.scanned < history.data.total
                    ? "This patient is older than the appointment window the console scans."
                    : "You haven't seen this patient yet — records open once a booking exists."
                }
              />
            </div>
          ) : (
            <div className="doc-scroll">
              <table className="doc-table">
                <TableHead columns={["When", "Visit", "Status", ""]} />
                <tbody>
                  {rows.map((row, index) => (
                    <tr
                      key={row.id}
                      className="doc-rise"
                      style={{ "--i": Math.min(index, 10) } as CSSProperties}
                    >
                      <td className="whitespace-nowrap">
                        <span className="doc-num block text-sm font-medium text-ink">
                          {formatDate(row.date)}
                        </span>
                        <span className="doc-num text-xs text-muted">
                          {formatTime(row.startTime)}
                        </span>
                      </td>
                      <td className="max-w-[18rem]">
                        <p className="text-sm text-ink">{row.reason ?? "No reason provided"}</p>
                        <p className="text-xs text-muted">{row.clinic?.name ?? row.mode}</p>
                      </td>
                      <td>
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="text-right">
                        <Link
                          href={`/doctor/appointments/${row.id}`}
                          className="inline-flex items-center gap-1 text-sm font-medium text-primary-ink hover:underline"
                          aria-label={`Open appointment on ${formatDate(row.date)}`}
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
        </section>

        {/* Documents */}
        <section className="doc-panel overflow-hidden" aria-labelledby="docs-title">
          <div className="doc-panel-head">
            <div>
              <h3 id="docs-title" className="font-display text-base font-semibold text-ink">
                Documents
              </h3>
              <p className="mt-0.5 text-xs text-muted">Uploaded by the patient for this visit.</p>
            </div>
            <span className="font-mono text-[0.63rem] uppercase tracking-[0.14em] text-muted">
              {documents.isLoading ? "loading…" : `${docs.length} files`}
            </span>
          </div>

          <div className="space-y-3 p-4">
            {documents.isLoading ? (
              <div className="space-y-2" aria-hidden="true">
                {Array.from({ length: 3 }).map((_, index) => (
                  <Skeleton key={index} className="h-16 w-full rounded-xl" />
                ))}
              </div>
            ) : documents.isError ? (
              <ErrorState
                error={documents.error}
                onRetry={() => documents.refetch()}
                compact
              />
            ) : docs.length === 0 ? (
              <EmptyState
                icon={<FileText className="h-6 w-6" aria-hidden="true" />}
                title="No documents on file"
                description="Nothing has been uploaded for this patient yet."
                className="border-0 shadow-none"
              />
            ) : (
              docs.map((document, index) => {
                const busy = summarize.isPending && summarize.variables === document.id;
                return (
                  <article
                    key={document.id}
                    className="doc-rise rounded-xl border border-line bg-surface-2/50 p-3.5"
                    style={{ "--i": Math.min(index, 8) } as CSSProperties}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">
                          {document.originalName}
                        </p>
                        <p className="mt-0.5 font-mono text-[0.63rem] uppercase tracking-[0.12em] text-muted">
                          {document.category.replace("_", " ")} ·{" "}
                          {formatFileSize(document.size)} · {formatDate(document.createdAt)}
                        </p>
                      </div>
                      <Badge variant={document.aiSummary ? "primary" : "neutral"}>
                        {document.aiSummary ? "Summarised" : "Not summarised"}
                      </Badge>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={busyDoc === document.id}
                        onClick={() => void download(document)}
                        iconLeft={<Download className="h-4 w-4" aria-hidden="true" />}
                      >
                        Download
                      </Button>
                      <Button
                        variant="quiet"
                        size="sm"
                        loading={busy}
                        onClick={() => summarize.mutate(document.id)}
                        iconLeft={
                          busy ? (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          ) : (
                            <Sparkles className="h-4 w-4" aria-hidden="true" />
                          )
                        }
                      >
                        {document.aiSummary ? "Re-read summary" : "AI summarise"}
                      </Button>
                    </div>

                    {document.aiSummary && openSummary !== document.id ? (
                      <button
                        type="button"
                        onClick={() => setOpenSummary(document.id)}
                        className="mt-3 text-left text-xs font-medium text-primary-ink hover:underline"
                      >
                        Show stored summary
                      </button>
                    ) : null}

                    {document.aiSummary && openSummary === document.id ? (
                      <div className="mt-3 rounded-lg border border-primary/25 bg-primary-soft p-3">
                        <p className="label-eyebrow">AI summary</p>
                        <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-ink">
                          {document.aiSummary}
                        </p>
                        <p className="mt-2 text-xs leading-relaxed text-muted">
                          Generated by the AI provider from whatever text it could read. If it says
                          the text was not extracted, open the original file — nothing is inferred.
                        </p>
                        <button
                          type="button"
                          onClick={() => setOpenSummary(null)}
                          className="mt-2 text-xs font-medium text-primary-ink hover:underline"
                        >
                          Hide summary
                        </button>
                      </div>
                    ) : null}
                  </article>
                );
              })
            )}
          </div>
        </section>
      </div>
    </>
  );
}
