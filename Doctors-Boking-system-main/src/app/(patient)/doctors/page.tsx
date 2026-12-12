import { Suspense } from "react";
import type { Metadata } from "next";
import { DoctorSearchScreen } from "@/features/search/DoctorSearchScreen";
import { DoctorCardSkeleton } from "@/components/ui/Skeleton";

export const metadata: Metadata = {
  title: "Find a doctor",
  description:
    "Search verified doctors in India by speciality, fee, language, rating and real-time availability.",
};

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
            <DoctorCardSkeleton />
            <DoctorCardSkeleton />
            <DoctorCardSkeleton />
          </div>
        </div>
      }
    >
      <DoctorSearchScreen />
    </Suspense>
  );
}
