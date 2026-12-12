"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, KeyRound } from "lucide-react";
import { forgotPasswordSchema } from "@mediai/validation";
import { http } from "../../lib/api";
import { Button, buttonClasses } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { cn } from "../../lib/cn";
import { friendlyMessage } from "../../lib/errors";

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a valid email");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await http.post<null>("/auth/forgot-password", { email: parsed.data.email });
      setSent(true);
    } catch (err) {
      setError(friendlyMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col justify-center px-4 py-12">
      <p className="label-eyebrow">Password recovery</p>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink">
        Reset your password
      </h1>
      <p className="mt-2 text-sm text-muted">
        Enter the email registered with MediAI. If an account exists, a reset code is on its way.
      </p>

      <div className="mt-4 rounded-card border border-dashed border-marigold/50 bg-marigold-soft px-4 py-3">
        <p className="text-xs leading-relaxed text-marigold-ink">
          <strong className="font-semibold">Dev mode:</strong> the reset code is printed to the
          API console and embedded in the email link (<span className="font-mono">
            /reset-password?email=…&code=…
          </span>
          ).
        </p>
      </div>

      {sent ? (
        <div className="mt-6 rounded-card border border-primary/30 bg-primary-soft p-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-primary-ink">
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            Check your inbox — and the API console
          </p>
          <p className="mt-2 text-sm text-muted">
            The code is valid for 15 minutes. Have it ready on the next screen.
          </p>
          <Link
            href={`/reset-password?email=${encodeURIComponent(email)}`}
            className={cn(buttonClasses("primary", "md", "mt-4 w-full"))}
          >
            I have my code
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={() => setSent(false)}
            className="mt-3 w-full text-center text-sm text-muted underline-offset-4 hover:text-ink hover:underline"
          >
            Use a different email
          </button>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
          <Input
            label="Email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={error}
            placeholder="you@example.com"
          />
          <Button type="submit" loading={submitting} fullWidth>
            Send reset code
          </Button>
        </form>
      )}

      <p className="mt-6 text-sm text-muted">
        Remembered it?{" "}
        <Link href="/login" className="font-medium text-primary-ink hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
