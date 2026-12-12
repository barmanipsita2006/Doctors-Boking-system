"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  LogOut,
  MailCheck,
  Plus,
  Save,
  ShieldPlus,
  Trash2,
} from "lucide-react";
import { http } from "@/lib/api";
import { qk } from "@/lib/queryKeys";
import { friendlyMessage, getErrorCode } from "@/lib/errors";
import { revealOnScroll, useMotionContext } from "@/lib/motion";
import { formatDate } from "@/lib/format";
import type { EmergencyContact, Gender, PatientProfile } from "@/lib/types";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DateInput } from "@/components/ui/DateInput";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Input, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { FormSkeleton, ListSkeleton } from "@/components/ui/Skeleton";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/features/auth/AuthProvider";

/** The API only accepts Indian mobile numbers for emergency contacts. */
const MOBILE_PATTERN = /^(\+91[- ]?)?[6-9]\d{9}$/;

const GENDER_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "Not specified" },
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
  { value: "OTHER", label: "Other" },
  { value: "PREFER_NOT_TO_SAY", label: "Prefer not to say" },
];

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

interface DetailsForm {
  fullName: string;
  phone: string;
  dateOfBirth: string;
  gender: Gender | "";
  address: string;
  city: string;
  state: string;
  postalCode: string;
  bloodGroup: string;
  allergies: string;
}

function seedForm(profile: PatientProfile): DetailsForm {
  return {
    fullName: profile.user.fullName ?? "",
    phone: profile.user.phone ?? "",
    dateOfBirth: profile.dateOfBirth ?? "",
    gender: profile.gender ?? "",
    address: profile.address ?? "",
    city: profile.city ?? "",
    state: profile.state ?? "",
    postalCode: profile.postalCode ?? "",
    bloodGroup: profile.bloodGroup ?? "",
    allergies: profile.allergies ?? "",
  };
}

/** `GET /patients/me` may be a bare object or wrapped by the envelope helper. */
function readProfile(value: PatientProfile | { data: PatientProfile } | undefined | null) {
  if (!value) return null;
  if ("data" in value && value.data) return value.data;
  return value as PatientProfile;
}

/**
 * `/profile` — identity, personal details and emergency contacts, all backed
 * by `GET/PATCH /patients/me` and `/patients/me/emergency-contacts`.
 */
export function ProfileScreen() {
  const [tab, setTab] = useState("details");

  useMotionContext(() => {
    const tweens = revealOnScroll("[data-profile-reveal]");
    return () => tweens.forEach((tween) => tween.kill());
  }, [tab]);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:py-12">
      <div data-profile-reveal className="max-w-2xl">
        <p className="label-eyebrow">Your account</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Profile
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Keep your details current so appointments, prescriptions and emergency calls go to the
          right person.
        </p>
      </div>

      <div data-profile-reveal className="mt-6">
        <IdentityCard />
      </div>

      <div data-profile-reveal className="mt-6">
        <Tabs
          label="Profile sections"
          value={tab}
          onChange={setTab}
          items={[
            { id: "details", label: "Personal details", content: <DetailsTab /> },
            { id: "contacts", label: "Emergency contacts", content: <ContactsTab /> },
            { id: "account", label: "Account", content: <AccountTab /> },
          ]}
        />
      </div>
    </div>
  );
}

/* ── Identity header ───────────────────────────────────────────────────── */

function IdentityCard() {
  const query = useQuery({
    queryKey: qk.profile.me,
    queryFn: () => http.get<PatientProfile>("/patients/me"),
    select: readProfile,
    retry: false,
  });

  if (query.isPending) {
    return (
      <section aria-busy="true" aria-label="Loading your profile" className="card p-5 sm:p-6">
        <div className="flex items-center gap-4" aria-hidden="true">
          <div className="h-14 w-14 animate-pulse rounded-full bg-surface-2" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-40 animate-pulse rounded bg-surface-2" />
            <div className="h-3 w-56 animate-pulse rounded bg-surface-2" />
          </div>
        </div>
      </section>
    );
  }

  if (query.isError) {
    return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  }

  const profile = query.data;
  if (!profile) {
    return (
      <EmptyState
        title="No patient profile yet"
        description="Your profile is created with your account. Sign out and back in if this persists."
      />
    );
  }

  return (
    <section aria-labelledby="identity-title" className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={profile.user.fullName} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="identity-title" className="truncate font-display text-xl font-semibold text-ink">
              {profile.user.fullName}
            </h2>
            {profile.user.emailVerified ? (
              <Badge variant="success" icon={<MailCheck className="h-3.5 w-3.5" aria-hidden="true" />}>
                Verified
              </Badge>
            ) : (
              <Badge variant="marigold">Email unverified</Badge>
            )}
          </div>
          <p className="mt-1 truncate text-sm text-muted">
            {profile.user.email}
            {profile.user.phone ? ` · ${profile.user.phone}` : ""}
          </p>
          <p className="mt-1 font-mono text-[0.65rem] uppercase tracking-[0.14em] text-muted">
            Patient since {formatDate(profile.createdAt)}
          </p>
        </div>
      </div>
    </section>
  );
}

/* ── Personal details ──────────────────────────────────────────────────── */

function DetailsTab() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { reload } = useAuth();
  const [form, setForm] = useState<DetailsForm | null>(null);
  const [seeded, setSeeded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  const query = useQuery({
    queryKey: qk.profile.me,
    queryFn: () => http.get<PatientProfile>("/patients/me"),
    select: readProfile,
    retry: false,
  });

  // Seed once, then let the user's edits win over background refetches.
  useEffect(() => {
    if (!query.data || seeded) return;
    setForm(seedForm(query.data));
    setSeeded(true);
  }, [query.data, seeded]);

  const save = useMutation({
    mutationFn: (payload: Record<string, unknown>) => http.patch<unknown>("/patients/me", payload),
    onSuccess: () => {
      toast.success("Profile updated", "Your details are saved and visible to your doctors.");
      setError(null);
      setDirty(false);
      void queryClient.invalidateQueries({ queryKey: qk.profile.me });
      void reload();
    },
    onError: (err) => {
      setError(
        getErrorCode(err) === "VALIDATION_ERROR"
          ? friendlyMessage(err, "Some fields look wrong — check them and try again.")
          : friendlyMessage(err, "We couldn't save your profile.")
      );
    },
  });

  const set = <K extends keyof DetailsForm>(key: K, value: DetailsForm[K]) => {
    setForm((current) => (current ? { ...current, [key]: value } : current));
    setDirty(true);
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form) return;
    if (form.fullName.trim().length < 2) {
      setError("Enter your full name (at least 2 characters).");
      return;
    }
    if (form.postalCode.trim() && form.postalCode.trim().length > 12) {
      setError("That postal code looks too long.");
      return;
    }

    const payload: Record<string, unknown> = {
      fullName: form.fullName.trim(),
      phone: form.phone.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      postalCode: form.postalCode.trim(),
      bloodGroup: form.bloodGroup,
      allergies: form.allergies.trim(),
    };
    // Empty `dateOfBirth` fails the API's `YYYY-MM-DD` regex — omit instead.
    if (form.dateOfBirth) payload.dateOfBirth = form.dateOfBirth;
    if (form.gender) payload.gender = form.gender;

    setError(null);
    save.mutate(payload);
  };

  if (query.isPending || !form) {
    return (
      <div aria-busy="true" aria-label="Loading your details">
        <FormSkeleton fields={6} />
      </div>
    );
  }

  if (query.isError) {
    return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  }

  return (
    <section aria-labelledby="details-title" className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="details-title" className="font-display text-lg font-semibold text-ink">
          Personal details
        </h2>
        <p aria-live="polite" className="text-xs text-muted">
          {dirty ? "Unsaved changes" : "All changes saved"}
        </p>
      </div>

      <form onSubmit={onSubmit} className="mt-4 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Full name"
            required
            value={form.fullName}
            onChange={(event) => set("fullName", event.target.value)}
            autoComplete="name"
            maxLength={120}
          />
          <Input
            label="Phone"
            type="tel"
            value={form.phone}
            onChange={(event) => set("phone", event.target.value)}
            autoComplete="tel"
            placeholder="+91 9876543210"
            hint="Shown to doctors you book with."
          />
          <DateInput
            label="Date of birth"
            value={form.dateOfBirth}
            onChange={(event) => set("dateOfBirth", event.target.value)}
            autoComplete="bday"
          />
          <Select
            label="Gender"
            options={GENDER_OPTIONS}
            value={form.gender}
            onChange={(event) => set("gender", event.target.value as Gender | "")}
          />
          <Select
            label="Blood group"
            options={[{ value: "", label: "Unknown" }, ...BLOOD_GROUPS.map((group) => ({ value: group, label: group }))]}
            value={form.bloodGroup}
            onChange={(event) => set("bloodGroup", event.target.value)}
            hint="Used by emergency services."
          />
          <Input
            label="City"
            value={form.city}
            onChange={(event) => set("city", event.target.value)}
            autoComplete="address-level2"
            maxLength={80}
          />
          <Input
            label="State"
            value={form.state}
            onChange={(event) => set("state", event.target.value)}
            autoComplete="address-level1"
            maxLength={80}
          />
          <Input
            label="Postal code"
            value={form.postalCode}
            onChange={(event) => set("postalCode", event.target.value)}
            autoComplete="postal-code"
            inputMode="numeric"
            maxLength={12}
          />
        </div>

        <Input
          label="Address"
          value={form.address}
          onChange={(event) => set("address", event.target.value)}
          autoComplete="street-address"
          maxLength={300}
        />

        <Textarea
          label="Allergies & notes"
          value={form.allergies}
          onChange={(event) => set("allergies", event.target.value)}
          maxLength={1000}
          rows={4}
          placeholder="Penicillin, dust allergy, known asthma…"
          hint="Visible to doctors you consult. Up to 1000 characters."
        />

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-accent/30 bg-accent-soft px-3 py-2 text-sm text-accent-ink"
          >
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="submit"
            loading={save.isPending}
            disabled={!dirty}
            iconLeft={<Save className="h-4 w-4" aria-hidden="true" />}
          >
            Save changes
          </Button>
          {dirty ? (
            <Button
              variant="ghost"
              onClick={() => {
                setForm(query.data ? seedForm(query.data) : null);
                setDirty(false);
                setError(null);
              }}
            >
              Discard
            </Button>
          ) : null}
        </div>
      </form>
    </section>
  );
}

/* ── Emergency contacts ────────────────────────────────────────────────── */

interface ContactForm {
  name: string;
  phone: string;
  relation: string;
}

const EMPTY_CONTACT: ContactForm = { name: "", phone: "", relation: "" };

function ContactsTab() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState<ContactForm>(EMPTY_CONTACT);
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<EmergencyContact | null>(null);

  const query = useQuery({
    queryKey: qk.profile.contacts,
    queryFn: () =>
      http.get<EmergencyContact[] | { data: EmergencyContact[] }>(
        "/patients/me/emergency-contacts"
      ),
    select: (value) =>
      Array.isArray(value) ? value : Array.isArray(value?.data) ? value.data : [],
    retry: false,
  });

  const add = useMutation({
    mutationFn: (payload: ContactForm) =>
      http.post<EmergencyContact>("/patients/me/emergency-contacts", {
        name: payload.name.trim(),
        phone: payload.phone.trim(),
        ...(payload.relation.trim() ? { relation: payload.relation.trim() } : {}),
      }),
    onSuccess: () => {
      toast.success("Contact added", "They can be reached if we need someone during your visit.");
      setForm(EMPTY_CONTACT);
      setError(null);
      void queryClient.invalidateQueries({ queryKey: qk.profile.contacts });
      void queryClient.invalidateQueries({ queryKey: qk.profile.me });
    },
    onError: (err) => setError(friendlyMessage(err, "We couldn't save that contact.")),
  });

  const remove = useMutation({
    mutationFn: (id: string) => http.delete<unknown>(`/patients/me/emergency-contacts/${id}`),
    onSuccess: () => {
      toast.success("Contact removed");
      setPendingDelete(null);
      void queryClient.invalidateQueries({ queryKey: qk.profile.contacts });
      void queryClient.invalidateQueries({ queryKey: qk.profile.me });
    },
    onError: (err) => toast.error("Couldn't remove contact", friendlyMessage(err)),
  });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = form.name.trim();
    const phone = form.phone.trim();
    if (name.length < 2) {
      setError("Enter the contact's name.");
      return;
    }
    if (!MOBILE_PATTERN.test(phone)) {
      setError("Enter a valid 10-digit Indian mobile number, e.g. 9876543210.");
      return;
    }
    setError(null);
    add.mutate({ ...form, name, phone });
  };

  const contacts = query.data ?? [];
  const atLimit = contacts.length >= 5;

  return (
    <div className="space-y-6">
      <section aria-labelledby="new-contact-title" className="card p-5 sm:p-6">
        <h2
          id="new-contact-title"
          className="flex items-center gap-2 font-display text-lg font-semibold text-ink"
        >
          <ShieldPlus className="h-4 w-4 text-primary" aria-hidden="true" />
          Add an emergency contact
        </h2>
        <p className="mt-1 text-sm text-muted">
          Up to 5 contacts. We only call these people if we cannot reach you.
        </p>

        <form onSubmit={onSubmit} className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Name"
              required
              value={form.name}
              onChange={(event) => setForm((c) => ({ ...c, name: event.target.value }))}
              maxLength={100}
              placeholder="Asha Verma"
            />
            <Input
              label="Mobile number"
              required
              type="tel"
              inputMode="numeric"
              value={form.phone}
              onChange={(event) => setForm((c) => ({ ...c, phone: event.target.value }))}
              placeholder="9876543210"
              hint="10-digit Indian mobile"
            />
            <Input
              label="Relation"
              value={form.relation}
              onChange={(event) => setForm((c) => ({ ...c, relation: event.target.value }))}
              maxLength={50}
              placeholder="Spouse"
            />
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-lg border border-accent/30 bg-accent-soft px-3 py-2 text-sm text-accent-ink"
            >
              {error}
            </p>
          ) : null}

          <Button
            type="submit"
            loading={add.isPending}
            disabled={atLimit}
            iconLeft={<Plus className="h-4 w-4" aria-hidden="true" />}
          >
            {atLimit ? "Limit reached (5)" : "Add contact"}
          </Button>
        </form>
      </section>

      <section aria-labelledby="contacts-title">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="contacts-title" className="font-display text-lg font-semibold text-ink">
            Saved contacts
          </h2>
          <p aria-live="polite" className="tabular text-sm text-muted">
            {query.isPending
              ? "Loading…"
              : `${contacts.length} of 5`}
          </p>
        </div>

        <div className="mt-3">
          {query.isPending ? (
            <div aria-hidden="true">
              <ListSkeleton rows={2} />
            </div>
          ) : query.isError ? (
            <ErrorState error={query.error} onRetry={() => void query.refetch()} />
          ) : contacts.length === 0 ? (
            <EmptyState
              icon={<ShieldPlus className="h-6 w-6" aria-hidden="true" />}
              title="No emergency contacts"
              description="Add someone we can reach if you are unavailable during a visit."
            />
          ) : (
            <ul className="space-y-3">
              {contacts.map((contact) => (
                <li key={contact.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="font-medium text-ink">{contact.name}</p>
                    <p className="mt-0.5 text-sm text-muted">
                      <a href={`tel:${contact.phone}`} className="hover:text-primary-ink">
                        {contact.phone}
                      </a>
                      {contact.relation ? ` · ${contact.relation}` : ""}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Remove ${contact.name}`}
                    loading={remove.isPending && remove.variables === contact.id}
                    onClick={() => setPendingDelete(contact)}
                    iconLeft={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <Modal
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        title="Remove this contact?"
        description={pendingDelete ? `${pendingDelete.name} · ${pendingDelete.phone}` : undefined}
        closeOnBackdrop={false}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPendingDelete(null)} disabled={remove.isPending}>
              Keep contact
            </Button>
            <Button
              variant="danger"
              loading={remove.isPending}
              onClick={() => pendingDelete && remove.mutate(pendingDelete.id)}
              iconLeft={<Trash2 className="h-4 w-4" aria-hidden="true" />}
            >
              Remove
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-muted">
          They will no longer be listed as someone we can call on your behalf.
        </p>
      </Modal>
    </div>
  );
}

/* ── Account ───────────────────────────────────────────────────────────── */

function AccountTab() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [busy, setBusy] = useState(false);

  const signOut = async () => {
    setBusy(true);
    try {
      await logout();
      router.replace("/login");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="account-title" className="card p-5 sm:p-6">
      <h2 id="account-title" className="font-display text-lg font-semibold text-ink">
        Account
      </h2>

      <dl className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <dt className="label-eyebrow">Email</dt>
          <dd className="mt-1 text-sm text-ink">{user?.email ?? "—"}</dd>
        </div>
        <div>
          <dt className="label-eyebrow">Role</dt>
          <dd className="mt-1 text-sm text-ink">{user?.role === "PATIENT" ? "Patient" : user?.role ?? "—"}</dd>
        </div>
        <div>
          <dt className="label-eyebrow">Email status</dt>
          <dd className="mt-1 text-sm text-ink">
            {user?.emailVerified ? "Verified" : "Not verified yet"}
          </dd>
        </div>
        <div>
          <dt className="label-eyebrow">Phone</dt>
          <dd className="mt-1 text-sm text-ink">{user?.phone ?? "Not added"}</dd>
        </div>
      </dl>

      {!user?.emailVerified ? (
        <p className="mt-4 flex items-start gap-2 rounded-card border border-marigold/40 bg-marigold-soft px-4 py-3 text-sm text-marigold-ink">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Verify your email from the link we sent you — some reminders are delivered there.
        </p>
      ) : null}

      <div className="mt-5">
        <Button
          variant="secondary"
          loading={busy}
          onClick={() => void signOut()}
          iconLeft={<LogOut className="h-4 w-4" aria-hidden="true" />}
        >
          Sign out
        </Button>
      </div>
    </section>
  );
}
