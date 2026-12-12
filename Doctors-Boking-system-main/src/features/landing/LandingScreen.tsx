"use client";

import { useQuery } from "@tanstack/react-query";
import { http } from "@/lib/api";
import { qk } from "@/lib/queryKeys";
import { gsap, ScrollTrigger, revealOnScroll, useMotionContext } from "@/lib/motion";
import type {
  DoctorListResponse,
  PublicSettings,
  SpecializationDto,
} from "@/lib/types";
import { Hero } from "./Hero";
import { Stats } from "./Stats";
import { CtaBand, HowItWorks, SpecialtiesSection } from "./Sections";
import { FeaturedDoctors } from "./FeaturedDoctors";

/**
 * Patient landing page — every number and card below is served by the API
 * (`/specializations`, `/doctors`), never authored here.
 *
 * Motion: (1) hero stagger, (2) scroll section reveals, (3) stat count-up,
 * (4) doctor-card entrance stagger — all inside `gsap.matchMedia`.
 */
export function LandingScreen() {
  const settingsQuery = useQuery({
    queryKey: qk.settings.public,
    queryFn: () => http.get<PublicSettings>("/settings/public"),
    staleTime: 5 * 60_000,
    retry: 0,
  });

  const specialtiesQuery = useQuery({
    queryKey: qk.specializations,
    queryFn: () => http.get<SpecializationDto[]>("/specializations"),
    staleTime: 5 * 60_000,
  });

  const featuredQuery = useQuery({
    queryKey: qk.doctors.search({ surface: "landing-featured" }),
    queryFn: () => http.get<DoctorListResponse>("/doctors", { params: { sort: "rating", limit: 6 } }),
  });

  const earliestQuery = useQuery({
    queryKey: qk.doctors.search({ surface: "landing-earliest" }),
    queryFn: () => http.get<DoctorListResponse>("/doctors", {
      params: { sort: "availability", limit: 1 },
    }),
    select: (response) => response.data[0] ?? null,
  });

  const videoCountQuery = useQuery({
    queryKey: qk.doctors.search({ surface: "landing-video-count" }),
    queryFn: () => http.get<DoctorListResponse>("/doctors", {
      params: { consultationType: "VIDEO", limit: 1 },
    }),
    select: (response) => response.pagination.total,
  });

  const totalDoctors = featuredQuery.data?.pagination.total ?? null;
  const specialties = specialtiesQuery.data?.length ?? null;
  const videoCount = videoCountQuery.data ?? null;
  const doctors = featuredQuery.data?.data ?? [];

  // (1) hero stagger + (2) section reveals — mount-time.
  useMotionContext(() => {
    const heroTween = gsap.fromTo(
      "[data-hero-item]",
      { autoAlpha: 0, y: 26 },
      { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.09, delay: 0.05, ease: "power3.out" }
    );
    const reveals = revealOnScroll("[data-reveal]");
    return () => {
      heroTween.kill();
      reveals.forEach((tween) => tween.kill());
    };
  }, []);

  // (3) stat count-up — runs once the API numbers land.
  useMotionContext(() => {
    const elements = gsap.utils.toArray<HTMLElement>("[data-count-to]");
    if (elements.length === 0) return;
    const counters = elements.map((element) => {
      const target = Number(element.dataset.countTo ?? "0");
      const state = { value: 0 };
      return gsap.to(state, {
        value: target,
        duration: 1.5,
        ease: "power2.out",
        scrollTrigger: { trigger: element, start: "top 88%", once: true },
        onStart: () => {
          element.textContent = "0";
        },
        onUpdate: () => {
          element.textContent = Math.round(state.value).toLocaleString("en-IN");
        },
        onComplete: () => {
          element.textContent = target.toLocaleString("en-IN");
        },
      });
    });
    return () => counters.forEach((tween) => tween.kill());
  }, [totalDoctors, specialties, videoCount]);

  // (4) doctor-card entrance stagger — re-runs when the grid swaps data.
  useMotionContext(() => {
    const cards = gsap.utils.toArray<HTMLElement>("[data-doctor-card]");
    if (cards.length === 0) return;
    const tween = gsap.fromTo(
      cards,
      { autoAlpha: 0, y: 22 },
      {
        autoAlpha: 1,
        y: 0,
        duration: 0.6,
        stagger: 0.07,
        ease: "power3.out",
        clearProps: "opacity,visibility,transform",
      }
    );
    return () => tween.kill();
  }, [doctors.length]);

  return (
    <>
      <Hero early={earliestQuery.data ?? null} loading={earliestQuery.isPending} />

      <Stats
        total={totalDoctors}
        specialties={specialties}
        video={videoCount}
        loading={
          featuredQuery.isPending || specialtiesQuery.isPending || videoCountQuery.isPending
        }
      />

      <HowItWorks />

      <SpecialtiesSection
        items={specialtiesQuery.data ?? []}
        loading={specialtiesQuery.isPending}
        error={specialtiesQuery.error}
        onRetry={() => void specialtiesQuery.refetch()}
      />

      <FeaturedDoctors
        doctors={doctors}
        loading={featuredQuery.isPending}
        error={featuredQuery.error}
        onRetry={() => void featuredQuery.refetch()}
      />

      <CtaBand emergencyNumber={settingsQuery.data?.emergencyNumber} />

      {/* Keeps ScrollTrigger honest when late-loading cards change the layout. */}
      <LayoutSync />
    </>
  );
}

function LayoutSync() {
  useMotionContext(() => {
    const timer = window.setTimeout(() => ScrollTrigger.refresh(), 400);
    return () => window.clearTimeout(timer);
  }, []);
  return null;
}
