"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { registerPatientSchema } from "@mediai/validation";
import type { RegisterPatientInput } from "@mediai/validation";
import { useAuth } from "./AuthProvider";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { DateInput } from "../../components/ui/DateInput";
import { useToast } from "../../components/ui/Toast";
import { friendlyMessage, type ApiError } from "../../lib/errors";

type FormState = Omit<RegisterPatientInput, "dateOfBirth" | "gender" | "address" | "city" | "state"> & {
  dateOfBirth?: string;
  gender?: string;
  address?: string;
  city?: string;
  state?: string;
};

const INITIAL: FormState = {
  fullName: "",
  email: "",
  phone: "",
  password: "",
  dateOfBirth: "",
  gender: "",
  address: "",
  city: "",
  state: "",
};

const GENDER_OPTIONS = [
  { value: "", label: "Not specified" },
  { value: "FEMALE", label: "Female" },
  { value: "MALE", label: "Male" },
  { value: "OTHER", label: "Other" },
  { value: "PREFER_NOT_TO_SAY", label: "Prefer not to say" },
];

export function RegisterPage() {
  const { registerPatient } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState<FormState>(INITIAL);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const update = (key: keyof FormState) => (value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const payload: Record<string, string | undefined> = { ...form };
    if (!payload.dateOfBirth) delete payload.dateOfBirth;
    if (!payload.gender) delete payload.gender;
    if (!payload.address) delete payload.address;
    if (!payload.city) delete payload.city;
    if (!payload.state) delete payload.state;

    const parsed = registerPatientSchema.safeParse(payload);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0]);
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const user = await registerPatient(parsed.data);
      toast.success("Account created", "Your MediAI profile is ready to use.");
      router.replace("/dashboard");
    } catch (error) {
      const apiError = error as ApiError;
      const nextErrors: Record<string, string> = {};
      for (const issue of apiError.fieldIssues) {
        nextErrors[issue.path] = issue.message;
      }
      nextErrors.form = friendlyMessage(error, "Registration failed");
      setErrors(nextErrors);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col justify-center px-4 py-10">
      <p className="label-eyebrow">New patient account</p>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink">
        Create your MediAI profile
      </h1>
      <p className="mt-2 text-sm text-muted">
        One account for bookings, prescriptions and records — always under your control.
      </p>

      <form onSubmit={onSubmit} noValidate className="mt-7 space-y-4">
        <Input
          label="Full name"
          required
          autoComplete="name"
          value={form.fullName}
          onChange={(event) => update("fullName")(event.target.value)}
          error={errors.fullName}
          placeholder="Aarav Sharma"
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Email"
            type="email"
            required
            autoComplete="email"
            value={form.email}
            onChange={(event) => update("email")(event.target.value)}
            error={errors.email}
            placeholder="you@example.com"
          />
          <Input
            label="Mobile number"
            type="tel"
            required
            autoComplete="tel"
            value={form.phone}
            onChange={(event) => update("phone")(event.target.value)}
            error={errors.phone}
            placeholder="98765 43210"
            hint="10-digit Indian mobile"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Password"
            type="password"
            required
            autoComplete="new-password"
            value={form.password}
            onChange={(event) => update("password")(event.target.value)}
            error={errors.password}
            hint="8+ characters, with a letter and a number"
          />
          <DateInput
            label="Date of birth"
            value={form.dateOfBirth ?? ""}
            onChange={(event) => update("dateOfBirth")(event.target.value)}
            error={errors.dateOfBirth}
          />
        </div>

        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="sr-only">Optional details</legend>
          <Select
            label="Gender"
            options={GENDER_OPTIONS}
            value={form.gender ?? ""}
            onChange={(event) => update("gender")(event.target.value)}
            error={errors.gender}
          />
          <Input
            label="City"
            value={form.city ?? ""}
            onChange={(event) => update("city")(event.target.value)}
            error={errors.city}
            placeholder="Kolkata"
          />
          <Input
            label="Address"
            className="sm:col-span-2"
            value={form.address ?? ""}
            onChange={(event) => update("address")(event.target.value)}
            error={errors.address}
            placeholder="Street, area, landmark"
          />
          <Input
            label="State"
            value={form.state ?? ""}
            onChange={(event) => update("state")(event.target.value)}
            error={errors.state}
            placeholder="West Bengal"
          />
        </fieldset>

        {errors.form ? (
          <p role="alert" className="rounded-lg border border-accent/30 bg-accent-soft px-3 py-2 text-sm text-accent-ink">
            {errors.form}
          </p>
        ) : null}

        <Button
          type="submit"
          loading={submitting}
          fullWidth
          size="lg"
          iconRight={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
        >
          Create account
        </Button>
      </form>

      <p className="mt-6 text-sm text-muted">
        Already registered?{" "}
        <Link href="/login" className="font-medium text-primary-ink hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
