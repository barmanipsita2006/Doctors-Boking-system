"use client";

import { useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bot,
  Download,
  FileText,
  FileUp,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { http, uploadForm } from "@/lib/api";
import { qk } from "@/lib/queryKeys";
import { friendlyMessage, getErrorCode } from "@/lib/errors";
import { revealOnScroll, useMotionContext } from "@/lib/motion";
import { formatFileSize, formatDate } from "@/lib/format";
import type { MedicalDocument, MedicalRecord, RecordCategory } from "@/lib/types";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Tabs } from "@/components/ui/Tabs";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";

const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPTED = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

const DOC_CATEGORIES = [
  { value: "", label: "Other (default)" },
  { value: "HISTORY", label: "Medical history" },
  { value: "LAB_REPORT", label: "Lab report" },
  { value: "DOCTOR_NOTE", label: "Doctor note" },
  { value: "SUMMARY", label: "Summary" },
  { value: "OTHER", label: "Other" },
];

const RECORD_CATEGORIES = [
  { value: "HISTORY", label: "Medical history" },
  { value: "LAB_REPORT", label: "Lab report" },
  { value: "DOCTOR_NOTE", label: "Doctor note" },
  { value: "SUMMARY", label: "Summary" },
];

const CATEGORY_TONE: Record<string, "primary" | "accent" | "marigold" | "neutral"> = {
  HISTORY: "primary",
  LAB_REPORT: "accent",
  DOCTOR_NOTE: "marigold",
  SUMMARY: "neutral",
  OTHER: "neutral",
};

/** The API wraps lists in `{ data, pagination }`; some older builds return arrays. */
function listOf<T>(value: T[] | { data: T[] } | undefined | null): T[] {
  if (Array.isArray(value)) return value;
  if (value && Array.isArray(value.data)) return value.data;
  return [];
}

/** Reads whatever the summarize endpoint answered without inventing content. */
function readSummary(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of ["summary", "aiSummary", "text", "content"]) {
      const candidate = record[key];
      if (typeof candidate === "string") return candidate;
    }
  }
  return null;
}

export function RecordsScreen() {
  const [tab, setTab] = useState("documents");

  useMotionContext(() => {
    const tweens = revealOnScroll("[data-records-reveal]");
    return () => tweens.forEach((tween) => tween.kill());
  }, [tab]);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:py-12">
      <div data-records-reveal className="max-w-2xl">
        <p className="label-eyebrow">Your health file</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Medical records
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Upload reports and prescriptions, ask the AI for a plain-language summary, and keep
          structured notes alongside them.
        </p>
      </div>

      <div data-records-reveal className="mt-6">
        <Tabs
          label="Record type"
          value={tab}
          onChange={setTab}
          items={[
            { id: "documents", label: "Documents", content: <DocumentsTab /> },
            { id: "structured", label: "Structured records", content: <StructuredTab /> },
          ]}
        />
      </div>
    </div>
  );
}

/* ── Documents (multipart upload) ─────────────────────────────────────── */

function DocumentsTab() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [category, setCategory] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [summaries, setSummaries] = useState<Record<string, string | null>>({});

  const query = useQuery({
    queryKey: qk.records.documents,
    queryFn: () =>
      http.get<MedicalDocument[] | { data: MedicalDocument[] }>("/medical-records/documents"),
    select: (value) => listOf<MedicalDocument>(value),
  });

  const upload = useMutation({
    mutationFn: (form: FormData) => uploadForm<unknown>("/medical-records/documents", form),
    onSuccess: () => {
      toast.success("Document uploaded", "It is now visible to you and your doctors.");
      setLocalError(null);
      if (fileRef.current) fileRef.current.value = "";
      setCategory("");
      void queryClient.invalidateQueries({ queryKey: qk.records.documents });
      void queryClient.invalidateQueries({ queryKey: qk.dashboard });
    },
    onError: (error) => {
      setLocalError(
        getErrorCode(error) === "VALIDATION_ERROR"
          ? friendlyMessage(error, "Only PDF, JPEG, PNG or WebP files up to 10 MB are accepted.")
          : friendlyMessage(error, "Upload failed.")
      );
    },
  });

  const summarize = useMutation({
    mutationFn: (id: string) => http.post<unknown>(`/medical-records/documents/${id}/summarize`),
    onSuccess: (value, id) => {
      setSummaries((current) => ({ ...current, [id]: readSummary(value) }));
      void queryClient.invalidateQueries({ queryKey: qk.records.documents });
    },
    onError: (error) => {
      toast.error("Summary unavailable", friendlyMessage(error));
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => http.delete<unknown>(`/medical-records/documents/${id}`),
    onSuccess: () => {
      toast.success("Document deleted");
      void queryClient.invalidateQueries({ queryKey: qk.records.documents });
      void queryClient.invalidateQueries({ queryKey: qk.dashboard });
    },
    onError: (error) => toast.error("Couldn't delete", friendlyMessage(error)),
  });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const input = fileRef.current?.files?.[0];
    if (!input) {
      setLocalError("Choose a file first.");
      return;
    }
    if (!ACCEPTED.includes(input.type)) {
      setLocalError("Only PDF, JPEG, PNG or WebP files are accepted.");
      return;
    }
    if (input.size > MAX_BYTES) {
      setLocalError(`File is ${formatFileSize(input.size)} — the limit is 10 MB.`);
      return;
    }
    const form = new FormData();
    form.append("file", input);
    if (category) form.append("category", category);
    setLocalError(null);
    upload.mutate(form);
  };

  const documents = query.data ?? [];

  return (
    <div className="space-y-6">
      <section aria-labelledby="upload-title" className="card p-5 sm:p-6">
        <h2 id="upload-title" className="font-display text-lg font-semibold text-ink">
          Upload a document
        </h2>
        <form onSubmit={onSubmit} className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="record-file" className="text-sm font-medium text-ink">
                File
                <span className="ml-1 text-accent" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                ref={fileRef}
                id="record-file"
                name="file"
                type="file"
                accept={ACCEPTED.join(",")}
                required
                className="w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm text-ink file:mr-3 file:rounded-md file:border-0 file:bg-primary-soft file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-primary-ink"
              />
              <p className="text-xs text-muted">PDF, JPEG, PNG or WebP · max 10 MB</p>
            </div>
            <Select
              label="Category"
              options={DOC_CATEGORIES}
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            />
          </div>
          <Button
            type="submit"
            loading={upload.isPending}
            iconLeft={<FileUp className="h-4 w-4" aria-hidden="true" />}
            className="sm:mb-0.5"
          >
            Upload
          </Button>
        </form>

        {localError ? (
          <p role="alert" className="mt-3 rounded-lg border border-accent/30 bg-accent-soft px-3 py-2 text-sm text-accent-ink">
            {localError}
          </p>
        ) : null}
      </section>

      <section aria-labelledby="documents-title">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="documents-title" className="font-display text-lg font-semibold text-ink">
            Your documents
          </h2>
          <p aria-live="polite" className="tabular text-sm text-muted">
            {query.isPending ? "Loading…" : `${documents.length} file${documents.length === 1 ? "" : "s"}`}
          </p>
        </div>

        <div className="mt-3">
          {query.isPending ? (
            <div aria-hidden="true">
              <ListSkeleton rows={3} />
            </div>
          ) : query.isError ? (
            <ErrorState error={query.error} onRetry={() => void query.refetch()} />
          ) : documents.length === 0 ? (
            <EmptyState
              icon={<FileText className="h-6 w-6" aria-hidden="true" />}
              title="No documents yet"
              description="Lab reports, prescriptions and discharge summaries you upload appear here."
            />
          ) : (
            <ul className="space-y-3">
              {documents.map((document) => {
                const summary =
                  summaries[document.id] !== undefined
                    ? summaries[document.id]
                    : document.aiSummary;
                return (
                  <li key={document.id} className="card p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-ink">{document.originalName}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                          <Badge variant={CATEGORY_TONE[document.category] ?? "neutral"}>
                            {document.category.replace("_", " ")}
                          </Badge>
                          <span className="tabular">{formatFileSize(document.size)}</span>
                          <span className="tabular">{formatDate(document.createdAt)}</span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={`/api/v1/medical-records/documents/${document.id}/download`}
                          download={document.originalName}
                          className={cn(buttonClasses("secondary", "sm"))}
                        >
                          <Download className="h-4 w-4" aria-hidden="true" />
                          Download
                        </a>
                        <Button
                          variant="ghost"
                          size="sm"
                          loading={summarize.isPending && summarize.variables === document.id}
                          onClick={() => summarize.mutate(document.id)}
                          iconLeft={<Sparkles className="h-4 w-4" aria-hidden="true" />}
                        >
                          AI summary
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Delete ${document.originalName}`}
                          loading={remove.isPending && remove.variables === document.id}
                          onClick={() => remove.mutate(document.id)}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>

                    <div aria-live="polite" className="mt-3">
                      {summary ? (
                        <p className="rounded-card border border-line bg-surface-2 px-4 py-3 text-sm leading-relaxed text-ink">
                          <span className="label-eyebrow mb-1 block">AI summary</span>
                          {summary}
                        </p>
                      ) : summaries[document.id] === null ? (
                        <p className="rounded-card border border-dashed border-marigold/50 bg-marigold-soft px-4 py-3 text-sm text-marigold-ink">
                          The AI could not extract text from this file — nothing was summarised.
                          Download it to read the original.
                        </p>
                      ) : summarize.isError && summarize.variables === document.id ? (
                        <p className="rounded-card border border-accent/30 bg-accent-soft px-4 py-3 text-sm text-accent-ink">
                          {friendlyMessage(summarize.error, "Summarisation is unavailable right now.")}
                        </p>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

/* ── Structured records ───────────────────────────────────────────────── */

function StructuredTab() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<RecordCategory>("HISTORY");
  const [content, setContent] = useState("");
  const [error, setError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: qk.records.structured,
    queryFn: () => http.get<MedicalRecord[] | { data: MedicalRecord[] }>("/medical-records"),
    select: (value) => listOf<MedicalRecord>(value),
  });

  const create = useMutation({
    mutationFn: () =>
      http.post<MedicalRecord>("/medical-records", {
        title: title.trim(),
        category,
        content: content.trim(),
      }),
    onSuccess: () => {
      toast.success("Record saved");
      setTitle("");
      setContent("");
      setError(null);
      void queryClient.invalidateQueries({ queryKey: qk.records.structured });
      void queryClient.invalidateQueries({ queryKey: qk.dashboard });
    },
    onError: (err) => setError(friendlyMessage(err, "We couldn't save that record.")),
  });

  const records = query.data ?? [];

  return (
    <div className="space-y-6">
      <section aria-labelledby="new-record-title" className="card p-5 sm:p-6">
        <h2 id="new-record-title" className="flex items-center gap-2 font-display text-lg font-semibold text-ink">
          <Plus className="h-4 w-4 text-primary" aria-hidden="true" />
          Add a record
        </h2>
        <form
          className="mt-4 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!title.trim()) {
              setError("Give the record a title.");
              return;
            }
            setError(null);
            create.mutate();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Title"
              required
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Blood pressure reading"
            />
            <Select
              label="Category"
              options={RECORD_CATEGORIES}
              value={category}
              onChange={(event) => setCategory(event.target.value as RecordCategory)}
            />
          </div>
          <Textarea
            label="Details"
            value={content}
            onChange={(event) => setContent(event.target.value)}
            placeholder="120/80 mmHg, taken at home after waking"
            hint="Plain text — this stays yours and is visible to doctors you consult."
          />
          {error ? (
            <p role="alert" className="rounded-lg border border-accent/30 bg-accent-soft px-3 py-2 text-sm text-accent-ink">
              {error}
            </p>
          ) : null}
          <Button type="submit" loading={create.isPending} iconLeft={<Bot className="h-4 w-4" aria-hidden="true" />}>
            Save record
          </Button>
        </form>
      </section>

      <section aria-labelledby="records-list-title">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="records-list-title" className="font-display text-lg font-semibold text-ink">
            Saved records
          </h2>
          <p aria-live="polite" className="tabular text-sm text-muted">
            {query.isPending ? "Loading…" : `${records.length} record${records.length === 1 ? "" : "s"}`}
          </p>
        </div>

        <div className="mt-3">
          {query.isPending ? (
            <div aria-hidden="true">
              <ListSkeleton rows={3} />
            </div>
          ) : query.isError ? (
            <ErrorState error={query.error} onRetry={() => void query.refetch()} />
          ) : records.length === 0 ? (
            <EmptyState
              title="No structured records"
              description="Add blood pressure readings, allergies or notes from a visit."
            />
          ) : (
            <ul className="space-y-3">
              {records.map((record) => (
                <li key={record.id} className="card p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-medium text-ink">{record.title}</h3>
                    <Badge variant={CATEGORY_TONE[record.category] ?? "neutral"}>
                      {record.category.replace("_", " ")}
                    </Badge>
                  </div>
                  {record.content ? (
                    <p className="mt-2 text-sm leading-relaxed text-muted">{record.content}</p>
                  ) : null}
                  <p className="mt-2 font-mono text-[0.65rem] uppercase tracking-[0.14em] text-muted">
                    {formatDate(record.recordedAt || record.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
