import type { Metadata } from "next";
import { AiView } from "./view";

export const metadata: Metadata = {
  title: "AI usage",
  description: "Latency, volume and token spend per AI provider.",
};

export default function AdminAiPage() {
  return <AiView />;
}
