"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { BadgeCheck, Languages, MapPin, Save, Stethoscope } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { http } from "@/lib/api";
import { friendlyMessage } from "@/lib/errors";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { Badge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { useToast } from "@/components/ui/Toast";
import { formatInr } from "@/lib/format";
import type { DoctorOwnProfile, DoctorProfilePatch } from "../types";
import { dk } from "../lib/keys";
import { doctorVerificationStatus, useDoctorSession } from "../lib/session";
import { PageHeader } from "../components/PageHeader";
import { VerificationBanner } from "../components/VerificationBanner";

interface FormState {
  qualification: string;
  experienceYears: string;
  bio: string;
  languages: string;
  consultationFee: string;
  onlineFee: string;
  allowsVideo: boolean;
  allowsAudio: boolean;
  allowsChat: boolean;
}

function toForm(profile: DoctorOwnProfile): FormState {
  return {
    qualification: profile.qualification ?? "",
    experienceYears: String(profile.experienceYears ?? 0),
    bio: profile.bio ?? "",
    languages: (profile.languages ?? []).join(", "),
    consultationFee: String(profile.consultationFee ?? 0),
    onlineFee: String(profile.onlineFee ?? 0),
    allowsVideo: Boolean(profile.allowsVideo),
    allowsAudio: Boolean(profile.allowsAudio),
    allowsChat: Boolean(profile.allowsChat),
  };
}

export default function DoctorProfilePage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const session = useDoctorSession();

  const query = useQuery({
    queryKey: dk.profile,
    queryFn: () => http.get<DoctorOwnProfile>("/doctors/me/profile"),
    staleTime: 60_000,
  });

  const [form, setForm] = useState<FormState | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (query.data && form === null) setForm(toForm(query.data));
  }, [query.data, form]);

  const patch = useMutation({
    mutationFn: (body: DoctorProfilePatch) =>
      http.patch<DoctorOwnProfile>("/doctors/me/profile", body),
    onSuccess: (updated) => {
      queryClient.setQueryData(dk.profile, updated);
      void queryClient.invalidateQueries({ queryKey: dk.me });
      setSaveError(null);
      toast.success("Profile updated", "Patients see the new details immediately.");
    },
    onError: (error) => setSaveError(friendlyMessage(error)),
  });

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (form && form.qualification.trim().length < 2) {
      next.qualification = "List at least your primary degree";
    }
    const experience = Number(form?.experienceYears);
    if (!form || Number.isNaN(experience) || experience < 0 || experience > 60) {
      next.experienceYears = "Experience must be between 0 and 60 years";
    }
    const clinicFee = Number(form?.consultationFee);
    if (!form || Number.isNaN(clinicFee) || clinicFee < 0 || clinicFee > 100000) {
      next.consultationFee = "Fee must be between ₹0 and ₹100,000";
    }
    const online = Number(form?.onlineFee);
    if (!form || Number.isNaN(online) || online < 0 || online > 100000) {
      next.onlineFee = "Fee must be between ₹0 and ₹100,000";
    }
    if (form && form.bio.length > 3000) next.bio = "Keep the bio under 3000 characters";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form || !validate()) return;
    patch.mutate({
      qualification: form.qualification.trim(),
      experienceYears: Number(form.experienceYears),
      bio: form.bio.trim(),
      languages: form.languages
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean),
      consultationFee: Number(form.consultationFee),
      onlineFee: Number(form.onlineFee),
      allowsVideo: form.allowsVideo,
      allowsAudio: form.allowsAudio,
      allowsChat: form.allowsChat,
    });
  };

  if (query.isLoading) {
    return (
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Skeleton className="h-96 w-full rounded-card" />
        <Skeleton className="h-72 w-full rounded-card" />
      </div>
    );
  }

  if (query.isError || !query.data || !form) {
    return (
      <div className="mx-auto max-w-xl">
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      </div>
    );
  }

  const profile = query.data;
  const status = doctorVerificationStatus(session.data) ?? profile.status ?? null;

  return (
    <>
      <PageHeader
        eyebrow="Account"
        title="Profile & fees"
        description="What patients read before they book. Fees apply to in-clinic visits; online consultations use the separate online fee."
        actions={
          <div className="flex items-center gap-2">
            <Badge variant={status === "VERIFIED" ? "primary" : "marigold"}>
              <BadgeCheck className="h-3 w-3" aria-hidden="true" />
              {status ?? "unknown"}
            </Badge>
          </div>
        }
      />

      <VerificationBanner status={status} />

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <form className="doc-panel overflow-hidden" noValidate onSubmit={onSubmit}>
          <div className="doc-panel-head">
            <h3 className="font-display text-base font-semibold text-ink">Public details</h3>
            <span className="font-mono text-[0.62rem] uppercase tracking-[0.16em] text-muted">
              PATCH /doctors/me/profile
            </span>
          </div>

          <div className="space-y-4 p-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Qualification"
                value={form.qualification}
                onChange={(event) => setForm({ ...form, qualification: event.target.value })}
                error={errors.qualification ?? null}
                placeholder="MBBS, MD (General Medicine)"
                required
              />
              <Input
                label="Years of experience"
                type="number"
                min={0}
                max={60}
                value={form.experienceYears}
                onChange={(event) => setForm({ ...form, experienceYears: event.target.value })}
                error={errors.experienceYears ?? null}
                required
              />
            </div>

            <Textarea
              label="Bio"
              hint="Shown on your public listing — what you treat, how you work."
              value={form.bio}
              onChange={(event) => setForm({ ...form, bio: event.target.value })}
              error={errors.bio ?? null}
              maxLength={3000}
            />

            <Input
              label="Languages"
              hint="Comma separated — e.g. English, Hindi, Marathi"
              value={form.languages}
              onChange={(event) => setForm({ ...form, languages: event.target.value })}
              iconLeft={<Languages className="h-4 w-4" aria-hidden="true" />}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="In-clinic fee"
                type="number"
                min={0}
                max={100000}
                value={form.consultationFee}
                onChange={(event) => setForm({ ...form, consultationFee: event.target.value })}
                error={errors.consultationFee ?? null}
                hint={`Currently ${formatInr(Number(form.consultationFee) || 0)}`}
                required
              />
              <Input
                label="Online fee"
                type="number"
                min={0}
                max={100000}
                value={form.onlineFee}
                onChange={(event) => setForm({ ...form, onlineFee: event.target.value })}
                error={errors.onlineFee ?? null}
                hint={`Currently ${formatInr(Number(form.onlineFee) || 0)}`}
                required
              />
            </div>

            <fieldset className="border-t border-line pt-4">
              <legend className="label-eyebrow">Consultation modes you accept</legend>
              <div className="mt-3 space-y-2">
                {(
                  [
                    { key: "allowsVideo", label: "Video consultations" },
                    { key: "allowsAudio", label: "Audio consultations" },
                    { key: "allowsChat", label: "Chat consultations" },
                  ] as const
                ).map((mode) => (
                  <label
                    key={mode.key}
                    className="flex cursor-pointer items-center gap-3 rounded-lg border border-line bg-surface-2/50 px-3.5 py-2.5 text-sm text-ink transition hover:border-primary/40"
                  >
                    <input
                      type="checkbox"
                      checked={form[mode.key]}
                      onChange={(event) =>
                        setForm({ ...form, [mode.key]: event.target.checked } as FormState)
                      }
                      className="h-4 w-4 rounded accent-primary"
                    />
                    {mode.label}
                  </label>
                ))}
              </div>
            </fieldset>

            {saveError ? (
              <div role="alert" className="rounded-lg border border-accent/40 bg-accent-soft px-3.5 py-3 text-sm font-medium text-accent-ink">
                {saveError}
              </div>
            ) : null}
          </div>

          <div className="flex justify-end border-t border-line px-4 py-3.5">
            <Button
              type="submit"
              loading={patch.isPending}
              iconLeft={<Save className="h-4 w-4" aria-hidden="true" />}
            >
              Save profile
            </Button>
          </div>
        </form>

        <aside className="space-y-5">
          <section className="doc-panel overflow-hidden" aria-labelledby="identity-heading">
            <div className="doc-panel-head">
              <h3 id="identity-heading" className="font-display text-base font-semibold text-ink">
                Practitioner identity
              </h3>
            </div>
            <div className="p-4">
              <div className="flex items-center gap-3">
                <Avatar name={profile.user.fullName} src={profile.user.avatarUrl} size="lg" meaningful />
                <div className="min-w-0">
                  <p className="truncate font-display text-lg font-semibold text-ink">
                    {profile.user.fullName}
                  </p>
                  <p className="truncate text-sm text-muted">{profile.user.email}</p>
                </div>
              </div>

              <dl className="mt-4 space-y-3 text-sm">
                <Read label="Specialization" value={profile.specialization?.name ?? "—"} icon={<Stethoscope className="h-3.5 w-3.5" aria-hidden="true" />} />
                <Read label="Medical reg. no." value={profile.medicalRegNo || "—"} mono />
                {profile.issuingAuthority ? (
                  <Read label="Issuing authority" value={profile.issuingAuthority} />
                ) : null}
                {typeof profile.rating === "number" ? (
                  <Read
                    label="Rating"
                    mono
                    value={`${profile.rating.toFixed(1)} / 5 · ${profile.reviewCount ?? 0} reviews`}
                  />
                ) : null}
              </dl>
            </div>
          </section>

          {profile.qualifications && profile.qualifications.length > 0 ? (
            <section className="doc-panel overflow-hidden" aria-labelledby="quals-heading">
              <div className="doc-panel-head">
                <h3 id="quals-heading" className="font-display text-base font-semibold text-ink">
                  Qualifications
                </h3>
              </div>
              <ul className="divide-y divide-line">
                {profile.qualifications.map((qualification) => (
                  <li key={qualification.id} className="px-4 py-3">
                    <p className="text-sm font-medium text-ink">{qualification.degree}</p>
                    <p className="text-xs text-muted">
                      {qualification.institution ?? "—"}
                      {qualification.year ? ` · ${qualification.year}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {profile.clinicAssignments && profile.clinicAssignments.length > 0 ? (
            <section className="doc-panel overflow-hidden" aria-labelledby="clinics-heading">
              <div className="doc-panel-head">
                <h3 id="clinics-heading" className="font-display text-base font-semibold text-ink">
                  Clinics
                </h3>
              </div>
              <ul className="divide-y divide-line">
                {profile.clinicAssignments.map((assignment) => (
                  <li key={assignment.clinic.id} className="flex items-start gap-2.5 px-4 py-3">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">
                        {assignment.clinic.name}
                        {assignment.isPrimary ? (
                          <Badge variant="primary" className="ml-2">
                            Primary
                          </Badge>
                        ) : null}
                      </p>
                      <p className="truncate text-xs text-muted">
                        {assignment.clinic.address}
                        {assignment.clinic.city ? `, ${assignment.clinic.city}` : ""}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </aside>
      </div>
    </>
  );
}

function Read({
  label,
  value,
  mono,
  icon,
}: {
  label: string;
  value: string;
  mono?: boolean;
  icon?: ReactNode;
}) {
  return (
    <div>
      <dt className="label-eyebrow">{label}</dt>
      <dd className={`mt-0.5 flex items-center gap-1.5 text-ink ${mono ? "doc-num" : ""}`}>
        {icon}
        {value}
      </dd>
    </div>
  );
}
