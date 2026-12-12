import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginPage } from "@/features/auth/LoginPage";
import { AuthFormSkeleton } from "@/features/auth/AuthSkeleton";

export const metadata: Metadata = { title: "Sign in" };

export default function Page() {
  return (
    <Suspense fallback={<AuthFormSkeleton />}>
      <LoginPage />
    </Suspense>
  );
}
