import type { Metadata } from "next";
import { RequireAuth } from "@/features/auth/AuthProvider";
import { AssistantScreen } from "@/features/assistant/AssistantScreen";

export const metadata: Metadata = {
  title: "AI assistant",
  description:
    "Describe your symptoms and get speciality guidance, doctor suggestions and booking help.",
};

export default function Page() {
  return (
    <RequireAuth>
      <AssistantScreen />
    </RequireAuth>
  );
}
