"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertOctagon, ArrowRight, Lock, Mail, Stethoscope } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { loginSchema } from "@mediai/validation";
import { http } from "@/lib/api";
import { friendlyMessage } from "@/lib/errors";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { LoginResponse, SessionUser } from "@/lib/types";
import { dk } from "../lib/keys";
import { DOCTOR_HOME, useDoctorSession } from "../lib/session";

const FIELD_ERRORS = (issues: Array<{ path: Array<string | number>; message: string }>) => {
  const map: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "");
    if (!map[key]) map[key] = issue.message;
  }
  return map;
};

export default function DoctorLoginPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const session = useDoctorSession();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);

  // Already signed in as a doctor → straight to the console.
  useEffect(() => {
    if (session.data?.role === "DOCTOR") router.replace(DOCTOR_HOME);
  }, [session.data, router]);

  const parsed = useMemo(() => {
    if (!touched) return null;
    return loginSchema.safeParse({ email, password });
  }, [touched, email, password]);

  const fieldErrors = parsed && !parsed.success ? FIELD_ERRORS(parsed.error.issues) : {};

  const login = useMutation({
    mutationFn: (input: { email: string; password: string }) =>
      http.post<LoginResponse>("/auth/login", input),
    onSuccess: (result) => {
      if (result.user.role !== "DOCTOR") {
        setAccountError(
          "This account has no doctor portal access. Sign in with a practitioner account to continue."
        );
        return;
      }
      queryClient.setQueryData(dk.me, result.user);
      queryClient.invalidateQueries({ queryKey: dk.stats });
      router.replace(DOCTOR_HOME);
      router.refresh();
    },
  });

  const serverFieldIssues = (() => {
    const details = (login.error as { fieldIssues?: Array<{ path: string; message: string }> })
      ?.fieldIssues;
    if (!Array.isArray(details)) return {} as Record<string, string>;
    const map: Record<string, string> = {};
    for (const issue of details) map[issue.path] = issue.message;
    return map;
  })();

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);
    const result = loginSchema.safeParse({ email, password });
    if (!result.success) return;
    login.mutate(result.data);
  };

  return (
    <div className="grid min-h-screen w-full lg:grid-cols-[1.05fr_1fr]">
      {/* Ink console panel */}
      <section className="relative hidden overflow-hidden bg-[#101713] px-10 py-12 lg:flex lg:flex-col">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(90% 55% at 0% 0%, rgb(95 203 152 / 0.16), transparent 62%), radial-gradient(70% 50% at 100% 100%, rgb(226 87 76 / 0.14), transparent 60%)",
          }}
        />
        <div className="relative">
          <span className="inline-flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#5fcb98] text-[#0d1310]">
              <Stethoscope className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="font-mono text-[0.68rem] uppercase tracking-[0.24em] text-[#97a79d]">
              MediAI · Doctor portal
            </span>
          </span>
        </div>

        <div className="relative mt-auto max-w-md">
          <p className="font-mono text-[0.68rem] uppercase tracking-[0.24em] text-[#5fcb98]">
            Clinical operations console
          </p>
          <h2 className="mt-3 font-display text-4xl font-bold leading-[1.08] tracking-tight text-[#edf2ee]">
            Your day, one board.
          </h2>
          <p className="mt-4 text-[0.95rem] leading-relaxed text-[#97a79d]">
            Triage incoming requests, keep the weekly schedule honest, review patient documents
            and issue printable prescriptions — all from a single desk.
          </p>
          <ul className="mt-7 space-y-2.5 font-mono text-[0.72rem] uppercase tracking-[0.14em] text-[#97a79d]">
            <li className="flex items-center gap-2.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#5fcb98]" aria-hidden="true" />
              Appointment state machine with audit trail
            </li>
            <li className="flex items-center gap-2.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#5fcb98]" aria-hidden="true" />
              Weekly availability + blocked dates
            </li>
            <li className="flex items-center gap-2.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#e2574c]" aria-hidden="true" />
              AI document summaries with honest fallbacks
            </li>
          </ul>
        </div>

        <p className="relative mt-10 font-mono text-[0.62rem] uppercase tracking-[0.18em] text-[#5f6a63]">
          Access is restricted to verified practitioners
        </p>
      </section>

      {/* Form */}
      <section className="flex flex-col justify-center bg-bg px-5 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-sm">
          <p className="label-eyebrow">Sign in</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink">
            Doctor console
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Use your registered practitioner account. Patients should sign in on the{" "}
            <Link href="/" className="font-medium text-primary-ink underline-offset-4 hover:underline">
              MediAI app
            </Link>
            .
          </p>

          <form onSubmit={onSubmit} noValidate className="mt-7 space-y-4">
            <Input
              label="Email address"
              type="email"
              name="email"
              autoComplete="username"
              placeholder="doctor@example.com"
              iconLeft={<Mail className="h-4 w-4" aria-hidden="true" />}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setAccountError(null);
              }}
              error={serverFieldIssues.email ?? fieldErrors.email}
              required
            />
            <Input
              label="Password"
              type="password"
              name="password"
              autoComplete="current-password"
              placeholder="••••••••"
              iconLeft={<Lock className="h-4 w-4" aria-hidden="true" />}
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setAccountError(null);
              }}
              error={serverFieldIssues.password ?? fieldErrors.password}
              required
            />

            {accountError || login.isError ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-accent/40 bg-accent-soft px-3.5 py-3"
              >
                <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-accent-ink" aria-hidden="true" />
                <p className="text-sm leading-relaxed text-accent-ink">
                  {accountError ??
                    friendlyMessage(login.error, "Sign-in failed. Check your credentials and retry.")}
                </p>
              </div>
            ) : null}

            <Button
              type="submit"
              fullWidth
              size="lg"
              loading={login.isPending}
              iconRight={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
            >
              {login.isPending ? "Signing in…" : "Enter console"}
            </Button>
          </form>

          <div className="mt-6 rounded-card border border-dashed border-line bg-surface px-4 py-3">
            <p className="font-mono text-[0.62rem] uppercase tracking-[0.16em] text-muted">
              Development seed
            </p>
            <p className="mt-1 font-mono text-[0.8rem] text-ink">doctor@example.com · Doctor@123</p>
            <button
              type="button"
              onClick={() => {
                setEmail("doctor@example.com");
                setPassword("Doctor@123");
              }}
              className="mt-1.5 text-xs font-medium text-primary-ink underline-offset-4 hover:underline"
            >
              Fill these credentials
            </button>
          </div>

          <p className="mt-6 text-xs leading-relaxed text-muted">
            Sessions use HTTP-only cookies with a 15-minute access token and 30-day refresh
            rotation — nothing is stored in browser storage.
          </p>
        </div>
      </section>
    </div>
  );
}
