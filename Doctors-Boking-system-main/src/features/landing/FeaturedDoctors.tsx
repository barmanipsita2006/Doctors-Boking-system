"use client";

import Link from "next/link";
import { ArrowRight, Star } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";
import { DoctorCardSkeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { DoctorCard } from "@/features/search/DoctorCard";
import type { DoctorCardDto } from "@/lib/types";

export function FeaturedDoctors({
  doctors,
  loading,
  error,
  onRetry,
}: {
  doctors: DoctorCardDto[];
  loading: boolean;
  error: unknown;
  onRetry: () => void;
}) {
  return (
    <section aria-labelledby="featured-title" className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
      <div data-reveal className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label-eyebrow">Top rated this week</p>
          <h2 id="featured-title" className="sweep mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Doctors patients rate highest
          </h2>
        </div>
        <Link href="/doctors" className={buttonClasses("secondary", "sm")}>
          See all doctors
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      <div className="mt-9">
        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <DoctorCardSkeleton key={index} />
            ))}
          </div>
        ) : error ? (
          <ErrorState error={error} onRetry={onRetry} />
        ) : doctors.length === 0 ? (
          <EmptyState
            icon={<Star className="h-6 w-6" aria-hidden="true" />}
            title="No doctors listed yet"
            description="Once the directory is populated you will see the highest-rated ones here."
            action={
              <Link href="/doctors" className={buttonClasses("secondary", "sm")}>
                Open the search
              </Link>
            }
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {doctors.map((doctor, index) => (
              <div key={doctor.id} data-doctor-card>
                <DoctorCard doctor={doctor} index={index} />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
