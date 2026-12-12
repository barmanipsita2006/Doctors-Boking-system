"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { friendlyMessage } from "@/lib/errors";
import { qk } from "@/lib/queryKeys";
import { login, fetchMe } from "../_lib/api";

const SEED_EMAIL = "admin@example.com";
const SEED_PASSWORD = "Admin@123";

/** Bare sign-in route (no sidebar): ink brand panel + parchment form. */
export function LoginForm() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [reveal, setReveal] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);

  const me = useQuery({
    queryKey: qk.auth.me,
    queryFn: fetchMe,
    retry: false,
    staleTime: 30_000,
  });

  const signIn = useMutation({
    mutationFn: (input: { email: string; password: string }) => login(input.email, input.password),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.auth.me });
      router.replace("/admin/dashboard");
    },
    onError: (error) => {
      setFormError(friendlyMessage(error));
    },
  });

  // Already signed in as an admin? Skip the form.
  useEffect(() => {
    if (me.data?.role === "ADMIN") router.replace("/admin/dashboard");
  }, [me.data, router]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next: { email?: string; password?: string } = {};
    if (!email.trim()) next.email = "Enter the admin email address.";
    else if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = "That doesn’t look like an email address.";
    if (!password) next.password = "Enter the password.";
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length > 0) return;
    signIn.mutate({ email: email.trim(), password });
  };

  const devSeed = process.env.NODE_ENV !== "production";

  return (
    <div className="grid min-h-screen bg-bg lg:grid-cols-[1.05fr_1fr]">
      {/* ink brand panel */}
      <aside className="relative hidden flex-col justify-between bg-[#101713] p-10 text-[#E9EFE9] lg:flex">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#26332C] bg-[#17211C]">
            <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
              <path
                d="M2 12h4l2-5 3 10 2.5-7 1.8 4H22"
                fill="none"
                stroke="#6FBF95"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <div>
            <p className="font-display text-lg font-bold tracking-tight">MediAI</p>
            <p className="ops-mono text-[0.6rem] uppercase tracking-[0.2em] text-[#9FB0A5]">
              Ops console
            </p>
          </div>
        </div>

        <div className="max-w-md">
          <p className="ops-mono text-[0.65rem] uppercase tracking-[0.22em] text-[#6FBF95]">
            Sanjeevani Pulse
          </p>
          <h1 className="mt-3 font-display text-4xl font-semibold leading-tight tracking-tight">
            Run the clinic platform, not a spreadsheet.
          </h1>
          <ul className="mt-6 space-y-3 text-sm text-[#9FB0A5]">
            {[
              "Verify doctors and keep the queue moving",
              "Watch bookings, refunds and payouts in one pass",
              "Moderate reviews and keep the audit trail honest",
            ].map((item) => (
              <li key={item} className="flex gap-2.5">
                <span aria-hidden="true" className="text-[#E6B055]">
                  ▪
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>

        <p className="ops-mono text-[0.6rem] uppercase tracking-[0.16em] text-[#6D7F75]">
          HTTP-only cookies · same-origin /api/v1 · role ADMIN
        </p>
      </aside>

      {/* form */}
      <main className="relative flex items-center justify-center px-6 py-14 sm:px-10" id="main-content">
        <div className="absolute right-5 top-5">
          <ThemeToggle />
        </div>

        <div className="w-full max-w-sm">
          <div className="lg:hidden">
            <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-line bg-surface text-primary-ink">
              <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
                <path
                  d="M2 12h4l2-5 3 10 2.5-7 1.8 4H22"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </div>

          <p className="label-eyebrow mt-5 lg:mt-0">Administrator access</p>
          <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink">
            Sign in to the console
          </h2>
          <p className="mt-2 text-sm text-muted">
            Restricted to accounts with the <span className="font-mono text-xs">ADMIN</span> role.
          </p>

          <form onSubmit={submit} noValidate className="mt-7 space-y-4">
            <Input
              label="Email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              error={errors.email}
              iconLeft={<KeyRound className="h-4 w-4" aria-hidden="true" />}
              placeholder="admin@example.com"
            />

            <Input
              label="Password"
              type={reveal ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              error={errors.password}
              iconLeft={<Lock className="h-4 w-4" aria-hidden="true" />}
              placeholder="••••••••••"
            />

            <button
              type="button"
              onClick={() => setReveal((value) => !value)}
              aria-pressed={reveal}
              className="-mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-muted transition hover:text-ink"
            >
              {reveal ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
              {reveal ? "Hide password" : "Show password"}
            </button>

            {formError ? (
              <p
                role="alert"
                className="rounded-lg border border-accent/40 bg-accent-soft px-3 py-2 text-sm font-medium text-accent-ink"
              >
                {formError}
              </p>
            ) : null}

            <Button type="submit" loading={signIn.isPending} fullWidth size="lg">
              {signIn.isPending ? "Signing in…" : "Sign in"}
            </Button>
          </form>

          {devSeed ? (
            <div className="mt-6 rounded-card border border-line bg-surface p-4">
              <p className="flex items-center gap-1.5 label-eyebrow">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Development seed
              </p>
              <p className="mt-2 font-mono text-xs text-ink">{SEED_EMAIL}</p>
              <p className="font-mono text-xs text-ink">{SEED_PASSWORD}</p>
              <button
                type="button"
                onClick={() => {
                  setEmail(SEED_EMAIL);
                  setPassword(SEED_PASSWORD);
                  setErrors({});
                  setFormError(null);
                }}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface-2 px-3 py-1.5 text-xs font-medium text-ink transition hover:border-primary/50"
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Fill the seed credentials
              </button>
            </div>
          ) : null}

          <p className="mt-6 text-xs leading-relaxed text-muted">
            Cookies are HTTP-only (<span className="font-mono">mediai_at</span> ·{" "}
            <span className="font-mono">mediai_rt</span>) and the console refreshes the session once
            automatically before giving up on a 401.
          </p>
        </div>
      </main>
    </div>
  );
}
