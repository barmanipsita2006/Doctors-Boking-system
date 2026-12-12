"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { resetPasswordSchema } from "@mediai/validation";
import { http } from "../../lib/api";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { useToast } from "../../components/ui/Toast";
import { friendlyMessage, type ApiError } from "../../lib/errors";

export function ResetPasswordPage() {
  const params = useSearchParams();
  const router = useRouter();
  const toast = useToast();

  const [email, setEmail] = useState(params.get("email") ?? "");
  const [code, setCode] = useState(params.get("code") ?? "");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  // The email service links here with ?email=…&code=… — prefill from it.
  useEffect(() => {
    const queryEmail = params.get("email");
    const queryCode = params.get("code");
    if (queryEmail) setEmail(queryEmail);
    if (queryCode) setCode(queryCode);
  }, [params]);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = resetPasswordSchema.safeParse({ email, code, password });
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
      await http.post<null>("/auth/reset-password", parsed.data);
      toast.success("Password updated", "Sign in with your new password.");
      router.replace("/login");
    } catch (error) {
      const apiError = error as ApiError;
      const nextErrors: Record<string, string> = {};
      for (const issue of apiError.fieldIssues) {
        nextErrors[issue.path] = issue.message;
      }
      nextErrors.form = friendlyMessage(error, "Could not reset the password");
      setErrors(nextErrors);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col justify-center px-4 py-12">
      <p className="label-eyebrow">Set a new password</p>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink">
        Choose a fresh password
      </h1>
      <p className="mt-2 text-sm text-muted">
        Paste the 6-digit code from your email, then pick a new password.
      </p>

      <form onSubmit={onSubmit} noValidate className="mt-7 space-y-4">
        <Input
          label="Email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={errors.email}
        />
        <Input
          label="Reset code"
          required
          inputMode="numeric"
          maxLength={6}
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
          placeholder="123456"
          className="tabular font-mono text-lg tracking-[0.5em]"
          error={errors.code}
        />
        <Input
          label="New password"
          type="password"
          required
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={errors.password}
          hint="8+ characters, with a letter and a number"
        />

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
          Update password
        </Button>
      </form>

      <p className="mt-6 text-sm text-muted">
        <Link href="/forgot-password" className="text-primary-ink hover:underline">
          Send me a new code
        </Link>
      </p>
    </div>
  );
}
