"use client";

import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { CalendarPlus, Clock4, Plus, Save, Trash2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { http } from "@/lib/api";
import { friendlyMessage } from "@/lib/errors";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { DateInput } from "@/components/ui/DateInput";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { formatDate, formatTime } from "@/lib/format";
import type { AvailabilityPayload, AvailabilityWindow, BlockedSlot } from "../types";
import { dk } from "../lib/keys";
import { istToday, sortWindows, validateWindows, weekdays, LOCATION_LABEL } from "../lib/utils";
import { PageHeader } from "../components/PageHeader";
import { ConfirmDialog } from "../components/ConfirmDialog";

const DURATIONS = [15, 20, 30, 45, 60];
const LOCATIONS = ["VIDEO", "IN_PERSON"] as const;

let tempCounter = 0;
function tempWindow(weekday: number): AvailabilityWindow {
  tempCounter += 1;
  return {
    id: `new-${tempCounter}`,
    weekday,
    startTime: "09:00",
    endTime: "13:00",
    slotDurationMins: 30,
    locationType: "IN_PERSON",
    clinicId: null,
  };
}

export default function DoctorSchedulePage() {
  const queryClient = useQueryClient();
  const toast = useToast();

  const availability = useQuery({
    queryKey: dk.availability,
    queryFn: () => http.get<AvailabilityWindow[]>("/availability"),
  });

  const blocked = useQuery({
    queryKey: dk.blocked,
    queryFn: () => http.get<BlockedSlot[]>("/availability/blocked"),
  });

  const [draft, setDraft] = useState<AvailabilityWindow[] | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Adopt the server's copy until the doctor starts editing.
  useEffect(() => {
    if (draft === null && availability.data) setDraft(sortWindows(availability.data));
  }, [availability.data, draft]);

  const windows = draft ?? [];
  const issues = useMemo(() => validateWindows(windows), [windows]);
  const issueByIndex = useMemo(() => {
    const map = new Map<number, string>();
    for (const issue of issues) {
      if (!map.has(issue.index)) map.set(issue.index, issue.message);
    }
    return map;
  }, [issues]);

  const dirty = draft !== null && JSON.stringify(draft) !== JSON.stringify(sortWindows(availability.data ?? []));
  const blockedCount = issues.length;

  const update = (index: number, patch: Partial<AvailabilityWindow>) => {
    setDraft((current) => {
      const next = [...(current ?? [])];
      const row = next[index];
      if (row) next[index] = { ...row, ...patch };
      return next;
    });
  };

  const addRow = (weekday: number) =>
    setDraft((current) => [...(current ?? []), tempWindow(weekday)].sort(
      (a, b) => (a.weekday - b.weekday) || (a.startTime.localeCompare(b.startTime))
    ));

  const removeRow = (index: number) =>
    setDraft((current) => (current ?? []).filter((_, position) => position !== index));

  const save = useMutation({
    mutationFn: (payload: AvailabilityPayload) => http.put<AvailabilityWindow[]>("/availability", payload),
    onSuccess: (result) => {
      queryClient.setQueryData(dk.availability, sortWindows(result ?? []));
      setDraft(sortWindows(result ?? []));
      setSaveError(null);
      toast.success("Availability saved", "Your week has been replaced with the version you just saved.");
    },
    onError: (error) => setSaveError(friendlyMessage(error)),
  });

  const onSave = () => {
    if (blockedCount > 0) {
      setSaveError("Fix the highlighted windows before saving.");
      return;
    }
    const payload: AvailabilityPayload = {
      windows: windows.map((window) => ({
        weekday: window.weekday,
        startTime: window.startTime,
        endTime: window.endTime,
        slotDurationMins: window.slotDurationMins,
        locationType: window.locationType,
        ...(window.clinicId ? { clinicId: window.clinicId } : {}),
      })),
    };
    save.mutate(payload);
  };

  return (
    <>
      <PageHeader
        eyebrow="Availability"
        title="Weekly schedule"
        description="Patients can only book inside these windows. Saving replaces the whole week, so add every day you want to work."
        actions={
          <>
            <Button
              variant="quiet"
              onClick={() => {
                setDraft(sortWindows(availability.data ?? []));
                setSaveError(null);
              }}
              disabled={!dirty || save.isPending}
            >
              Discard changes
            </Button>
            <Button
              onClick={onSave}
              loading={save.isPending}
              disabled={!dirty || blockedCount > 0}
              iconLeft={<Save className="h-4 w-4" aria-hidden="true" />}
            >
              {dirty ? "Save week" : "No changes"}
            </Button>
          </>
        }
      />

      {saveError ? (
        <div role="alert" className="mb-5 rounded-card border border-accent/40 bg-accent-soft px-4 py-3 text-sm font-medium text-accent-ink">
          {saveError}
        </div>
      ) : null}

      {availability.isLoading ? (
        <div className="space-y-3" aria-hidden="true">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-20 w-full rounded-card" />
          ))}
        </div>
      ) : availability.isError ? (
        <ErrorState error={availability.error} onRetry={() => availability.refetch()} />
      ) : (
        <div className="space-y-3">
          {weekdays().map((day, dayIndex) => {
            const rows = windows
              .map((window, index) => ({ window, index }))
              .filter((row) => row.window.weekday === day.index);

            return (
              <section
                key={day.index}
                className="doc-panel overflow-hidden"
                aria-label={`${day.long} availability`}
              >
                <div className="doc-panel-head">
                  <div className="flex items-baseline gap-3">
                    <h3 className="font-display text-base font-semibold text-ink">{day.long}</h3>
                    <span className="font-mono text-[0.63rem] uppercase tracking-[0.16em] text-muted">
                      {rows.length === 0
                        ? "not available"
                        : `${rows.length} window${rows.length === 1 ? "" : "s"}`}
                    </span>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => addRow(day.index)}
                    iconLeft={<Plus className="h-4 w-4" aria-hidden="true" />}
                  >
                    Add window
                  </Button>
                </div>

                {rows.length === 0 ? (
                  <p className="px-4 py-4 text-sm text-muted">
                    No consulting hours on {day.long}. Patients will see no slots for this day.
                  </p>
                ) : (
                  <ul className="divide-y divide-line">
                    {rows.map(({ window, index }, rowIndex) => {
                      const error = issueByIndex.get(index);
                      return (
                        <li
                          key={window.id}
                          className="doc-rise grid gap-3 px-4 py-3.5 sm:grid-cols-[repeat(4,minmax(0,1fr))_auto] sm:items-end"
                          style={{ "--i": dayIndex + rowIndex } as CSSProperties}
                        >
                          <Input
                            aria-label={`${day.long} window ${rowIndex + 1} start time`}
                            type="time"
                            value={window.startTime}
                            onChange={(event) => update(index, { startTime: event.target.value })}
                            error={error && error.includes("start") ? error : null}
                          />
                          <Input
                            aria-label={`${day.long} window ${rowIndex + 1} end time`}
                            type="time"
                            value={window.endTime}
                            onChange={(event) => update(index, { endTime: event.target.value })}
                            error={error && !error.includes("start") ? error : null}
                          />
                          <Select
                            aria-label={`${day.long} window ${rowIndex + 1} slot duration`}
                            value={String(window.slotDurationMins)}
                            onChange={(event) =>
                              update(index, { slotDurationMins: Number(event.target.value) })
                            }
                            options={DURATIONS.map((value) => ({
                              value: String(value),
                              label: `${value} min slots`,
                            }))}
                          />
                          <Select
                            aria-label={`${day.long} window ${rowIndex + 1} consultation type`}
                            value={window.locationType}
                            onChange={(event) =>
                              update(index, {
                                locationType: event.target.value as AvailabilityWindow["locationType"],
                              })
                            }
                            options={LOCATIONS.map((value) => ({
                              value,
                              label: LOCATION_LABEL[value],
                            }))}
                          />
                          <div className="flex items-center justify-between gap-2 sm:justify-end">
                            <span className="doc-num text-xs text-muted sm:hidden">
                              {formatTime(window.startTime)} – {formatTime(window.endTime)}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeRow(index)}
                              aria-label={`Remove the ${formatTime(window.startTime)} window on ${day.long}`}
                              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-surface text-muted transition hover:border-accent/50 hover:text-accent-ink"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}

      <BlockedDatesPanel query={blocked} />
    </>
  );
}

/* ── Blocked dates ─────────────────────────────────────────────────────── */

interface BlockedQuery {
  data: BlockedSlot[] | undefined;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => void;
}

function BlockedDatesPanel({ query }: { query: BlockedQuery }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const today = istToday();

  const [date, setDate] = useState(today);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const invalidate = () => void queryClient.invalidateQueries({ queryKey: dk.blocked });

  const add = useMutation({
    mutationFn: (body: {
      date: string;
      startTime?: string;
      endTime?: string;
      reason?: string;
    }) => http.post<BlockedSlot>("/availability/blocked", body),
    onSuccess: () => {
      invalidate();
      setStartTime("");
      setEndTime("");
      setReason("");
      setFormError(null);
      toast.success("Time blocked", "Those hours are hidden from patients.");
    },
    onError: (error) => setFormError(friendlyMessage(error)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => http.delete<null>(`/availability/blocked/${id}`),
    onSuccess: () => {
      setConfirmId(null);
      invalidate();
      toast.success("Block removed");
    },
    onError: (error) => {
      setConfirmId(null);
      setFormError(friendlyMessage(error));
    },
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!date) {
      setFormError("Pick a date to block.");
      return;
    }
    if ((startTime && !endTime) || (!startTime && endTime)) {
      setFormError("Give both a start and an end time, or leave both empty for a full day.");
      return;
    }
    if (startTime && endTime && endTime <= startTime) {
      setFormError("The end time must be after the start time.");
      return;
    }
    add.mutate({
      date,
      ...(startTime && endTime ? { startTime, endTime } : {}),
      ...(reason.trim() ? { reason: reason.trim() } : {}),
    });
  };

  const rows = query.data ?? [];

  return (
    <section className="doc-panel mt-6 overflow-hidden" aria-labelledby="blocked-heading">
      <div className="doc-panel-head">
        <div>
          <h3 id="blocked-heading" className="font-display text-base font-semibold text-ink">
            Blocked dates
          </h3>
          <p className="mt-0.5 text-xs text-muted">
            Holidays and personal time off — these override your weekly windows.
          </p>
        </div>
        <span className="font-mono text-[0.63rem] uppercase tracking-[0.16em] text-muted">
          {query.isLoading ? "loading…" : `${rows.length} upcoming`}
        </span>
      </div>

      <div className="grid gap-5 p-4 lg:grid-cols-[1.1fr_1fr]">
        <form onSubmit={submit} noValidate className="space-y-3">
          <DateInput
            label="Date"
            value={date}
            min={today}
            onChange={(event) => setDate(event.target.value)}
            required
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="From"
              type="time"
              hint="Optional"
              value={startTime}
              onChange={(event) => setStartTime(event.target.value)}
            />
            <Input
              label="Until"
              type="time"
              hint="Optional"
              value={endTime}
              onChange={(event) => setEndTime(event.target.value)}
            />
          </div>
          <Textarea
            label="Reason"
            placeholder="Diaper leave, conference, surgery day…"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={200}
          />
          {formError ? (
            <p role="alert" className="text-sm font-medium text-accent-ink">
              {formError}
            </p>
          ) : null}
          <Button
            type="submit"
            loading={add.isPending}
            iconLeft={<CalendarPlus className="h-4 w-4" aria-hidden="true" />}
          >
            Block this time
          </Button>
        </form>

        <div>
          {query.isLoading ? (
            <div className="space-y-2" aria-hidden="true">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : query.isError ? (
            <ErrorState error={query.error} onRetry={() => query.refetch()} compact />
          ) : rows.length === 0 ? (
            <EmptyState
              icon={<Clock4 className="h-6 w-6" aria-hidden="true" />}
              title="Nothing blocked"
              description="Your weekly windows are the only constraint right now."
              className="border-0 shadow-none"
            />
          ) : (
            <ul className="space-y-2">
              {rows.map((row, index) => (
                <li
                  key={row.id}
                  className="doc-rise flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-2/60 px-3.5 py-2.5"
                  style={{ "--i": index } as CSSProperties}
                >
                  <div className="min-w-0">
                    <p className="doc-num truncate text-sm font-medium text-ink">
                      {formatDate(row.date)}
                      {row.startTime && row.endTime
                        ? ` · ${formatTime(row.startTime)}–${formatTime(row.endTime)}`
                        : " · full day"}
                    </p>
                    {row.reason ? (
                      <p className="truncate text-xs text-muted">{row.reason}</p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfirmId(row.id)}
                    aria-label={`Remove block on ${formatDate(row.date)}`}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-muted transition hover:border-accent/50 hover:text-accent-ink"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmId !== null}
        title="Remove this block?"
        description="Patients will be able to book inside these hours again, subject to your weekly windows."
        confirmLabel="Remove block"
        confirmVariant="danger"
        loading={remove.isPending}
        onConfirm={() => confirmId && remove.mutate(confirmId)}
        onClose={() => setConfirmId(null)}
      />
    </section>
  );
}
