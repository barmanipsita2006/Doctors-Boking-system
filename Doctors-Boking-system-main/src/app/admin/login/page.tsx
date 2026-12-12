import type { Metadata } from "next";
import { LoginForm } from "../_components/LoginForm";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Administrator sign-in for the MediAI ops console.",
};

export default function AdminLoginPage() {
  return <LoginForm />;
}
