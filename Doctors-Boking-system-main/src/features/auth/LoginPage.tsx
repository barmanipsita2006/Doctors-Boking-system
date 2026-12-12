"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, KeyRound } from "lucide-react";
import { loginSchema } from "@mediai/validation";
import { useAuth } from "./AuthProvider";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { friendlyMessage, type ApiError } from "../../lib/errors";
import { useToast } from "../../components/ui/Toast";

const DEMO = { email: "patient@example.com", password: "Patient@123" };

export function LoginPage() {
  const { login, status } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const params = useSearchParams();
  const next = params.get("next");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [submitting, setSubmitting] = useState(false);

  // Already signed in (deep link back to /login) → leave immediately.
  useEffect(() => {
    if (status === "authenticated") router.replace(next ?? "/dashboard");
  }, [status, router, next]);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const fieldErrors: typeof errors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as "email" | "password";
        if (key === "email" || key === "password") fieldErrors[key] = issue.message;
      }
      setErrors(fieldErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const user = await login(parsed.data.email, parsed.data.password);
      toast.success(`Welcome back, ${user.fullName.split(" ")[0]}`);
      router.replace(next ?? "/dashboard");
    } catch (error) {
      const apiError = error as ApiError;
      const fieldIssues = apiError.fieldIssues;
      const nextErrors: typeof errors = {};
      for (const issue of fieldIssues) {
        if (issue.path === "email") nextErrors.email = issue.message;
        if (issue.path === "password") nextErrors.password = issue.message;
      }
      nextErrors.form = friendlyMessage(error, "Sign in failed");
      setErrors(nextErrors);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col justify-center px-4 py-12">
      <p className="label-eyebrow">Patient sign in</p>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink">
        Good to see you again
      </h1>
      <p className="mt-2 text-sm text-muted">
        Sign in to manage appointments, records and prescriptions.
      </p>

      <form onSubmit={onSubmit} noValidate className="mt-7 space-y-4">
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={errors.email}
          placeholder="you@example.com"
        />
        <Input
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={errors.password}
          placeholder="••••••••"
        />

        {errors.form ? (
          <p role="alert" className="rounded-lg border border-accent/30 bg-accent-soft px-3 py-2 text-sm text-accent-ink">
            {errors.form}
          </p>
        ) : null}

        <Button type="submit" loading={submitting} fullWidth iconRight={<ArrowRight className="h-4 w-4" aria-hidden="true" />}>
          Sign in
        </Button>
      </form>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
        <Link href="/forgot-password" className="inline-flex items-center gap-1.5 text-primary-ink hover:underline">
          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
          Forgot password
        </Link>
      </div>

      <p className="mt-6 text-sm text-muted">
        New to MediAI?{" "}
        <Link href="/register" className="font-medium text-primary-ink hover:underline">
          Create a patient account
        </Link>
      </p>

      <div className="mt-6 rounded-card border border-dashed border-line bg-surface-2 p-4">
        <p className="label-eyebrow">Development login</p>
        <button
          type="button"
          onClick={() => {
            setEmail(DEMO.email);
            setPassword(DEMO.password);
          }}
          className="mt-2 block w-full rounded-lg border border-line bg-surface px-3 py-2 text-left font-mono text-xs text-ink transition hover:border-primary/40"
        >
          {DEMO.email} · {DEMO.password}
          <span className="mt-1 block text-[0.65rem] uppercase tracking-[0.14em] text-muted">
            click to fill
          </span>
        </button>
      </div>
    </div>
  );
}
