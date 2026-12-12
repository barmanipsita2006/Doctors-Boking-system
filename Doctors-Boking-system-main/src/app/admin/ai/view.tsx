"use client";

import { useQuery } from "@tanstack/react-query";
import { Activity, CalendarClock, Timer, TriangleAlert, Zap } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { ak } from "../_lib/keys";
import { fetchAiUsage } from "../_lib/api";
import { Page, Panel } from "../_components/Page";
import { KpiCard } from "../_components/KpiCard";
import { MeterBar } from "../_components/charts/MeterBar";
import { DataTable, type Column } from "../_components/DataTable";
import type { AiUsageRow } from "../_lib/types";

/** Latency guide for a chat turn (ms) — a display guide, not an API value. */
const LATENCY_GUIDE_MS = 2000;

export function AiView() {
  const usage = useQuery({
    queryKey: ak.aiUsage,
    queryFn: fetchAiUsage,
    refetchInterval: 60_000,
  });

  const summary = usage.data?.summary;
  const rows = usage.data?.rows ?? [];
  const features = usage.data?.features ?? [];
  const maxRequests = Math.max(1, ...rows.map((row) => row.requests ?? 0));
  const maxTokens = Math.max(1, ...rows.map((row) => row.totalTokens ?? 0));
  const maxFeature = Math.max(1, ...features.map((feature) => feature.count ?? 0));

  const columns: Array<Column<AiUsageRow>> = [
    {
      key: "model",
      header: "Model",
      render: (row) => (
        <div className="min-w-[13rem]">
          <p className="ops-mono font-medium text-ink">{row.model}</p>
          <p className="text-[0.7rem] text-muted">
            {row.requestShare != null ? `${row.requestShare.toFixed(1)}% of all requests` : "share not reported"}
          </p>
        </div>
      ),
    },
    {
      key: "requests",
      header: "Requests",
      render: (row) => (
        <MeterBar
          percent={((row.requests ?? 0) / maxRequests) * 100}
          valueText={row.requests != null ? row.requests.toLocaleString() : "—"}
          tone="primary"
          ariaLabel={`${row.model}: ${row.requests ?? "unknown"} requests`}
        />
      ),
    },
    {
      key: "tokens",
      header: "Tokens",
      render: (row) => (
        <div className="min-w-[9rem]">
          <MeterBar
            percent={((row.totalTokens ?? 0) / maxTokens) * 100}
            valueText={row.totalTokens != null ? row.totalTokens.toLocaleString() : "—"}
            tone="marigold"
            ariaLabel={`${row.model}: ${row.totalTokens ?? "unknown"} tokens`}
          />
          <p className="ops-mono mt-1 text-[0.62rem] text-muted">
            {row.promptTokens != null ? `${row.promptTokens.toLocaleString()} in` : "— in"} ·{" "}
            {row.completionTokens != null ? `${row.completionTokens.toLocaleString()} out` : "— out"}
          </p>
        </div>
      ),
    },
  ];

  return (
    <Page
      eyebrow="AI operations"
      title="AI usage"
      description="Volume, latency and token spend as reported by GET /admin/ai/usage. Refreshes every minute; nothing here is a forecast."
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Requests"
          value={usage.isPending ? undefined : summary?.requests ?? null}
          format={(value) => value.toLocaleString()}
          icon={<Activity className="h-4 w-4" />}
          hint="Total AI calls recorded."
        />
        <KpiCard
          label="Requests today"
          value={usage.isPending ? undefined : summary?.requestsToday ?? null}
          format={(value) => value.toLocaleString()}
          icon={<CalendarClock className="h-4 w-4" />}
          accent="rgb(var(--c-marigold))"
          hint="Rolling 24h window."
        />
        <KpiCard
          label="Avg latency"
          value={usage.isPending ? undefined : summary?.avgLatencyMs ?? null}
          format={(value) => `${Math.round(value)} ms`}
          icon={<Timer className="h-4 w-4" />}
          accent="rgb(var(--c-forest))"
          hint={`Guide for a chat turn: ${LATENCY_GUIDE_MS} ms.`}
        />
        <KpiCard
          label="Errors"
          value={usage.isPending ? undefined : summary?.errors ?? null}
          format={(value) => value.toLocaleString()}
          icon={<TriangleAlert className="h-4 w-4" />}
          accent="rgb(var(--c-coral))"
          hint={
            summary?.errorRate != null ? `${summary.errorRate.toFixed(1)}% of requests failed.` : "Failed calls in the window."
          }
        />
      </div>

      <Panel
        title="By model"
        description={
          usage.data
            ? `${rows.length} model${rows.length === 1 ? "" : "s"} reported · ${summary?.tokens?.toLocaleString() ?? "—"} tokens in the window`
            : "Loading AI usage…"
        }
        flush
      >
        <div className="mt-4">
          <DataTable
            caption="AI usage broken down by model"
            columns={columns}
            rows={rows}
            rowKey={(row) => row.id}
            isLoading={usage.isPending}
            error={usage.isError ? usage.error : undefined}
            onRetry={() => usage.refetch()}
            minWidth={720}
            emptyTitle="No model usage recorded"
            emptyDescription="Once the AI endpoints are called, the per-model breakdown shows up here."
          />
        </div>
      </Panel>

      <Panel
        title="Popular AI features"
        description={
          usage.data
            ? features.length > 0
              ? `${features.length} feature${features.length === 1 ? "" : "s"} called in the window.`
              : "The endpoint reported no feature breakdown."
            : "Loading feature usage…"
        }
      >
        {usage.isError ? null : features.length === 0 && !usage.isPending ? (
          <EmptyState
            title="No feature usage yet"
            description="When patients chat with the assistant or book through AI, the counts land here."
          />
        ) : usage.isPending ? (
          <div className="space-y-3" aria-hidden="true">
            {[0, 1, 2].map((index) => (
              <div key={index} className="h-5 w-2/3 rounded bg-surface-2" />
            ))}
          </div>
        ) : (
          <ul className="space-y-3">
            {features.map((feature) => (
              <li key={feature.id} className="flex flex-wrap items-center gap-3">
                <span className="w-40 shrink-0 text-sm font-medium text-ink">{feature.feature}</span>
                <MeterBar
                  className="min-w-[10rem] flex-1"
                  percent={((feature.count ?? 0) / maxFeature) * 100}
                  valueText={feature.count != null ? feature.count.toLocaleString() : "—"}
                  tone="primary"
                  ariaLabel={`${feature.feature}: ${feature.count ?? "unknown"} calls`}
                />
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel
        title="Reading this screen"
        description="Bars are relative within the table — never absolute capacity."
      >
        <ul className="space-y-2 text-sm leading-relaxed text-muted">
          <li>
            <strong className="text-ink">Requests</strong> — bar length is the busiest model in the
            window; the number is the exact count the API reported.
          </li>
          <li>
            <strong className="text-ink">Tokens</strong> — prompt + completion tokens per model, with
            the split underneath.
          </li>
          <li>
            <strong className="text-ink">Errors</strong> — highlighted above 5%. A null value means the
            API didn’t report it, not that it is zero.
          </li>
          <li>
            <strong className="text-ink">
              <Zap className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
              Latency
            </strong>{" "}
            — compared against the {LATENCY_GUIDE_MS} ms guide for a single chat turn.
          </li>
        </ul>
      </Panel>
    </Page>
  );
}
