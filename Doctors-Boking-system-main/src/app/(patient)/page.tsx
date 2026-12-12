import type { Metadata } from "next";
import { LandingScreen } from "@/features/landing/LandingScreen";

export const metadata: Metadata = {
  title: {
    absolute: "MediAI — Find the right doctor. Book smarter.",
  },
  keywords: [
    "doctor booking India",
    "video consultation",
    "medical records",
    "AI health assistant",
  ],
};

/** `/` — patient landing page (route group keeps the URL clean). */
export default function HomePage() {
  return <LandingScreen />;
}
