"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  GraduationCap,
  MapPin,
  Phone,
  Mail,
} from "lucide-react";
import type { DoctorStatus } from "@mediai/shared-types";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Rating } from "@/components/ui/Rating";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { friendlyMessage } from "@/lib/errors";
import { formatDate, formatDateTime, formatInr, relativeTime } from "@/lib/format";
import { ak } from "../../_lib/keys";
import { fetchAuditLogs, fetchDoctorDetail, setDoctorStatus } from "../../_lib/api";
import { Page, Panel } from "../../_components/Page";
import { StatusBadge, statusLabel } from "../../_components/StatusBadge";
import { ConfirmDialog } from "../../_components/ConfirmDialog";

type DoctorAction = Extract<DoctorStatus, "VERIFIED" | "REJECTED" | "SUSPENDED">;

const ACTION_COPY: Record<DoctorAction, { label: string; consequence: string }> = {
  VERIFIED: {
    label: "Verify doctor",
    consequence: "They become visible in patient search and can accept bookings straight away.",
  },
  REJECTED: {
    label: "Reject application",
    consequence: "They stay hidden from patients and can contact support to re-apply.",
  },
  SUSPENDED: {
    label: "Suspend doctor",
    consequence: "Removed from search results immediately; existing appointments are unaffected.",
  },
};

interface Milestone {
  key: string;
  at: string | null;
  text: string;
  sub: string | null;
  tone: "primary" | "accent" | "marigold";
}

export function DoctorDetailView({ id }: { id: string }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState<DoctorAction | null>(null);

  const detail = useQuery({
    queryKey: ak.doctor(id),
    queryFn: () => fetchDoctorDetail(id),
  });

  // Verification trail: audit entries for this doctor (client-filtered, since
  // resource filters aren't part of the documented contract) + profile milestones.
  const audit = useQuery({
    queryKey: ak.audit({ scope: "doctor", id, limit: 50 }),
    queryFn: () => fetchAuditLogs({ limit: 50 }),
    retry: false,
    staleTime: 30_000,
  });

  const updateStatus = useMutation({
    mutationFn: (action: DoctorAction) => setDoctorStatus(id, action),
    onSuccess: (_data, action) => {
      toast.success(`Status → ${statusLabel(action)}`, "The doctor's profile has been updated.");
      void queryClient.invalidateQueries({ queryKey: ak.doctor(id) });
      void queryClient.invalidateQueries({ queryKey: ["admin", "doctors"] });
      void queryClient.invalidateQueries({ queryKey: ak.dashboard });
      setPending(null);
    },
    onError: (error) => toast.error("Status change failed", friendlyMessage(error)),
  });

  if (detail.isPending) {
    return (
      <div className="ops-page mx-auto max-w-[1440px] space-y-6" aria-hidden="true">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-40 w-full" />
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  if (detail.isError || !detail.data) {
    return (
      <div className="ops-page mx-auto max-w-3xl space-y-4">
        <Link
          href="/admin/doctors"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary-ink hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to the verification queue
        </Link>
        <ErrorState error={detail.error} onRetry={() => detail.refetch()} />
      </div>
    );
  }

  const doctor = detail.data;
  const auditRows = audit.data?.data ?? [];
  const trail = auditRows.filter(
    (entry) =>
      entry.resourceId === id ||
      (entry.metadata?.doctorId === id) ||
      (entry.metadata?.userId === id)
  );

  const milestones: Milestone[] = [];
  trail.forEach((entry) => {
    milestones.push({
      key: `audit-${entry.id}`,
      at: entry.createdAt,
      text: entry.action,
      sub: [entry.actorName ?? entry.actorId ?? "system", entry.ip].filter(Boolean).join(" · "),
      tone: entry.action.toUpperCase().includes("REJECT") || entry.action.toUpperCase().includes("SUSPEND")
        ? "accent"
        : "primary",
    });
  });
  if (doctor.createdAt) {
    milestones.push({
      key: "created",
      at: doctor.createdAt,
      text: "Account created",
      sub: "Registration received",
      tone: "marigold",
    });
  }
  if (doctor.verifiedAt) {
    milestones.push({
      key: "verified",
      at: doctor.verifiedAt,
      text: "Verification timestamp recorded",
      sub: doctor.verified ? "Marked verified" : null,
      tone: "primary",
    });
  }
  milestones.sort((a, b) => {
    if (!a.at) return 1;
    if (!b.at) return -1;
    return b.at.localeCompare(a.at);
  });

  return (
    <Page
      eyebrow="Doctor"
      title={doctor.fullName}
      description={`${doctor.specialization?.name ?? "Specialty not set"} · ${doctor.qualification || "Qualification not set"}`}
      actions={
        <>
          <Link
            href="/admin/doctors"
            className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-ink transition hover:border-primary/50"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Queue
          </Link>
          {doctor.status !== "VERIFIED" ? (
            <Button onClick={() => setPending("VERIFIED")}>Verify</Button>
          ) : null}
          {doctor.status !== "REJECTED" ? (
            <Button variant="secondary" onClick={() => setPending("REJECTED")}>
              Reject
            </Button>
          ) : null}
          {doctor.status !== "SUSPENDED" ? (
            <Button variant="danger" onClick={() => setPending("SUSPENDED")}>
              Suspend
            </Button>
          ) : null}
        </>
      }
    >
      {/* identity card */}
      <section className="card flex flex-wrap items-start gap-5 p-5 sm:p-6">
        <Avatar name={doctor.fullName} src={doctor.avatarUrl} size="lg" meaningful />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-xl font-semibold tracking-tight text-ink">
              {doctor.fullName}
            </h2>
            <StatusBadge status={doctor.status} />
            {doctor.verified ? <Badge variant="primary">Verified profile</Badge> : null}
          </div>
          <p className="mt-1 text-sm text-muted">
            {doctor.specialization?.name ?? "—"} · {doctor.experienceYears} years experience ·{" "}
            {doctor.languages.length > 0 ? doctor.languages.join(", ") : "languages not listed"}
          </p>
          <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
            <div>
              <dt className="label-eyebrow">Registration</dt>
              <dd className="ops-mono mt-1 text-sm text-ink">{doctor.medicalRegNo ?? "—"}</dd>
            </div>
            <div>
              <dt className="label-eyebrow">Consultation fee</dt>
              <dd className="ops-num mt-1 text-sm text-ink">
                {doctor.consultationFee != null ? formatInr(doctor.consultationFee) : "—"}
                <span className="text-muted">
                  {" "}
                  · online{" "}
                  {doctor.onlineFee != null ? formatInr(doctor.onlineFee) : "—"}
                </span>
              </dd>
            </div>
            <div>
              <dt className="label-eyebrow">Rating</dt>
              <dd className="mt-1">
                <span className="inline-flex items-center gap-2">
                  <Rating value={doctor.rating} size="sm" showValue />
                  <span className="text-xs text-muted">({doctor.reviewCount} reviews)</span>
                </span>
              </dd>
            </div>
            <div>
              <dt className="label-eyebrow">Contact</dt>
              <dd className="mt-1 flex flex-wrap items-center gap-3 text-sm text-ink">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                  {doctor.email ?? "not exposed"}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                  {doctor.phone ?? "—"}
                </span>
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
          <Panel title="Qualifications" description="Degrees reported on the profile.">
            {doctor.qualifications.length > 0 ? (
              <ul className="space-y-3">
                {doctor.qualifications.map((qualification) => (
                  <li key={qualification.id} className="flex items-start gap-3">
                    <span className="mt-0.5 text-primary-ink" aria-hidden="true">
                      <GraduationCap className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-medium text-ink">{qualification.degree}</p>
                      <p className="text-xs text-muted">
                        {qualification.institution ?? "Institution not listed"}
                        {qualification.year ? ` · ${qualification.year}` : ""}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : doctor.qualification ? (
              <p className="text-sm text-ink">{doctor.qualification}</p>
            ) : (
              <EmptyState title="No qualifications listed" description="The profile has none yet." />
            )}
          </Panel>

          <Panel title="Clinics" description="Practice locations attached to this doctor.">
            {doctor.clinics.length > 0 ? (
              <ul className="space-y-3">
                {doctor.clinics.map((clinic) => (
                  <li key={clinic.id} className="flex items-start gap-3">
                    <span className="mt-0.5 text-primary-ink" aria-hidden="true">
                      <MapPin className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink">
                        {clinic.name}
                        {clinic.isPrimary ? (
                          <Badge variant="outline" className="ml-2">
                            primary
                          </Badge>
                        ) : null}
                      </p>
                      <p className="text-xs text-muted">
                        {clinic.address}, {clinic.city}, {clinic.state}
                      </p>
                      {clinic.openingHours ? (
                        <p className="ops-mono mt-0.5 text-[0.63rem] uppercase tracking-[0.12em] text-muted">
                          {clinic.openingHours}
                        </p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="No clinics linked" description="Online-only profile." />
            )}
          </Panel>

          <Panel title="Recent reviews" description="Latest patient feedback on this profile.">
            {doctor.reviews.length > 0 ? (
              <ul className="space-y-4">
                {doctor.reviews.slice(0, 5).map((review) => (
                  <li key={review.id} className="border-b border-line pb-3 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between gap-3">
                      <Rating value={review.rating} size="sm" showValue />
                      <span className="ops-mono text-[0.63rem] uppercase tracking-[0.12em] text-muted">
                        {review.createdAt ? formatDate(review.createdAt) : ""}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted">
                      {review.comment ?? "No comment left."}
                    </p>
                    <p className="mt-1 text-xs font-medium text-ink">{review.patientName}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="No reviews yet" description="Reviews appear after completed visits." />
            )}
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel
            title="Verification timeline"
            description="Audit entries for this account plus profile milestones."
          >
            {audit.isError ? (
              <p className="mb-3 rounded-lg border border-line bg-surface-2 px-3 py-2 text-xs text-muted">
                Audit endpoint unavailable — showing milestones from the profile only.
              </p>
            ) : null}
            {milestones.length === 0 ? (
              <EmptyState
                title="No history yet"
                description="Nothing has happened to this account so far."
              />
            ) : (
              <ol className="ops-timeline">
                {milestones.map((milestone) => (
                  <li key={milestone.key} data-tone={milestone.tone}>
                    <p className="text-sm font-medium leading-snug text-ink">{milestone.text}</p>
                    <p className="ops-mono mt-0.5 text-[0.63rem] uppercase tracking-[0.12em] text-muted">
                      {milestone.at ? formatDateTime(milestone.at) : "date not set"}
                    </p>
                    {milestone.sub ? (
                      <p className="mt-0.5 text-xs text-muted">{milestone.sub}</p>
                    ) : null}
                  </li>
                ))}
              </ol>
            )}
            <p className="mt-4 border-t border-line pt-3 text-xs text-muted">
              Current status: <strong className="text-ink">{statusLabel(doctor.status)}</strong>
              {doctor.verifiedAt ? ` · verified ${relativeTime(doctor.verifiedAt)}` : ""}
            </p>
          </Panel>

          <Panel title="Bio" description="Self-declared summary shown to patients.">
            <p className="text-sm leading-relaxed text-muted">
              {doctor.bio ?? "No bio provided."}
            </p>
          </Panel>
        </div>
      </div>

      <ConfirmDialog
        open={pending !== null}
        title={pending ? ACTION_COPY[pending].label : ""}
        tone={pending === "VERIFIED" ? "default" : "danger"}
        confirmLabel={pending ? ACTION_COPY[pending].label : "Confirm"}
        loading={updateStatus.isPending}
        description={
          pending ? (
            <>
              <p>
                Change <strong>{doctor.fullName}</strong> to{" "}
                <strong>{statusLabel(pending)}</strong>?
              </p>
              <p className="mt-2 text-muted">{ACTION_COPY[pending].consequence}</p>
            </>
          ) : null
        }
        onConfirm={() => {
          if (pending) updateStatus.mutate(pending);
        }}
        onClose={() => setPending(null)}
      />
    </Page>
  );
}
