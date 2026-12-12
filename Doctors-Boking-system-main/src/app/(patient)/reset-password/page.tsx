import { Suspense } from "react";
import type { Metadata } from "next";
import { ResetPasswordPage } from "@/features/auth/ResetPasswordPage";
import { AuthFormSkeleton } from "@/features/auth/AuthSkeleton";

export const metadata: Metadata = { title: "Reset password" };

export default function Page() {
  return (
    <Suspense fallback={<AuthFormSkeleton />}>
      <ResetPasswordPage />
    </Suspense>
  );
}
