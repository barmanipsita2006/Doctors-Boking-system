import { prisma } from "../lib/prisma";
import { AppError } from "../lib/errors";
import { pagination } from "../lib/response";
import type { DoctorSearchQuery } from "@mediai/shared-types";
import { getNextAvailableSlot } from "./availability.service";
import type { Prisma } from "@prisma/client";

type DoctorInclude = {
  specialization: true;
  user: { select: { fullName: true; avatarUrl: true; email: true } };
  clinicAssignments: { include: { clinic: true } };
};

const doctorInclude: DoctorInclude = {
  specialization: true,
  user: { select: { fullName: true, avatarUrl: true, email: true } },
  clinicAssignments: { include: { clinic: true } },
};

/** Public doctor search (§17/§33) — all data comes from the database. */
export async function searchDoctors(query: DoctorSearchQuery) {
  const page = query.page ?? 1;
  const limit = query.limit ?? 12;

  const and: Prisma.DoctorWhereInput[] = [];

  if (query.location) {
    and.push({
      clinicAssignments: {
        some: { clinic: { city: { contains: query.location, mode: "insensitive" } } },
      },
    });
  }

  if (query.q) {
    and.push({
      OR: [
        { user: { fullName: { contains: query.q, mode: "insensitive" } } },
        { bio: { contains: query.q, mode: "insensitive" } },
        { qualification: { contains: query.q, mode: "insensitive" } },
        { specialization: { name: { contains: query.q, mode: "insensitive" } } },
      ],
    });
  }

  const where: Prisma.DoctorWhereInput = {
    status: "VERIFIED",
    deletedAt: null,
    ...(and.length ? { AND: and } : {}),
    ...(query.specialization
      ? {
          specialization: {
            OR: [
              { slug: { equals: slugify(query.specialization), mode: "insensitive" } },
              { name: { contains: query.specialization, mode: "insensitive" } },
            ],
          },
        }
      : {}),
    ...(query.minFee !== undefined || query.maxFee !== undefined
      ? { consultationFee: { gte: query.minFee, lte: query.maxFee } }
      : {}),
    ...(query.minRating !== undefined ? { rating: { gte: query.minRating } } : {}),
    ...(query.experience !== undefined ? { experienceYears: { gte: query.experience } } : {}),
    ...(query.gender ? { gender: query.gender } : {}),
    ...(query.language ? { languages: { has: query.language } } : {}),
  };

  const orderBy: Prisma.DoctorOrderByWithRelationInput =
    query.sort === "fee_asc"
      ? { consultationFee: "asc" }
      : query.sort === "fee_desc"
        ? { consultationFee: "desc" }
        : query.sort === "experience"
          ? { experienceYears: "desc" }
          : { rating: "desc" };

  const [total, doctors] = await Promise.all([
    prisma.doctor.count({ where }),
    prisma.doctor.findMany({
      where,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
      include: doctorInclude,
    }),
  ]);

  const items = await Promise.all(
    doctors.map(async (d) => ({
      id: d.id,
      fullName: d.user.fullName,
      avatarUrl: d.user.avatarUrl,
      specialization: d.specialization,
      qualification: d.qualification,
      experienceYears: d.experienceYears,
      gender: d.gender,
      languages: d.languages,
      rating: Number(d.rating.toFixed(1)),
      reviewCount: d.reviewCount,
      consultationFee: d.consultationFee,
      onlineFee: d.onlineFee,
      status: d.status,
      city: d.clinicAssignments[0]?.clinic.city ?? null,
      clinicNames: items_clinicNames(d),
      modes: activeModes(d),
      nextAvailable:
        query.sort === "availability"
          ? await getNextAvailableSlot(d.id)
          : await getNextAvailableSlot(d.id),
    }))
  );

  // "Earliest availability" sorting is resolved after computing real slots.
  if (query.sort === "availability") {
    items.sort((a, b) => {
      if (!a.nextAvailable) return 1;
      if (!b.nextAvailable) return -1;
      const av = `${a.nextAvailable.date}${a.nextAvailable.time}`;
      const bv = `${b.nextAvailable.date}${b.nextAvailable.time}`;
      return av.localeCompare(bv);
    });
  }

  return { data: items, pagination: pagination(page, limit, total) };
}

function items_clinicNames(d: { clinicAssignments: { clinic: { name: string } }[] }): string[] {
  return d.clinicAssignments.map((c) => c.clinic.name);
}

function activeModes(d: {
  allowsAudio: boolean;
  allowsVideo: boolean;
  allowsChat: boolean;
  clinicAssignments: unknown[];
}): ("IN_PERSON" | "VIDEO" | "AUDIO" | "CHAT")[] {
  const modes: ("IN_PERSON" | "VIDEO" | "AUDIO" | "CHAT")[] = [];
  if (d.clinicAssignments.length > 0) modes.push("IN_PERSON");
  if (d.allowsVideo) modes.push("VIDEO");
  if (d.allowsAudio) modes.push("AUDIO");
  if (d.allowsChat) modes.push("CHAT");
  return modes;
}

function slugify(value: string): string {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

/** Full public profile (§18). */
export async function getDoctorProfile(doctorId: string) {
  const doctor = await prisma.doctor.findFirst({
    where: { id: doctorId, status: "VERIFIED", deletedAt: null },
    include: {
      ...doctorInclude,
      qualifications: { orderBy: { year: "desc" } },
      reviews: {
        where: { status: "APPROVED" },
        orderBy: { createdAt: "desc" },
        take: 20,
        include: { patient: { include: { user: { select: { fullName: true } } } } },
      },
    },
  });
  if (!doctor) throw AppError.notFound("Doctor not found");

  const ratingBreakdown = await prisma.review.groupBy({
    by: ["rating"],
    where: { doctorId, status: "APPROVED" },
    _count: { _all: true },
  });

  const nextAvailable = await getNextAvailableSlot(doctorId);

  return {
    id: doctor.id,
    fullName: doctor.user.fullName,
    avatarUrl: doctor.user.avatarUrl,
    verified: doctor.status === "VERIFIED",
    verifiedAt: doctor.verifiedAt,
    specialization: doctor.specialization,
    qualifications: doctor.qualifications,
    qualification: doctor.qualification,
    experienceYears: doctor.experienceYears,
    gender: doctor.gender,
    languages: doctor.languages,
    bio: doctor.bio,
    medicalRegNo: doctor.medicalRegNo,
    consultationFee: doctor.consultationFee,
    onlineFee: doctor.onlineFee,
    rating: Number(doctor.rating.toFixed(1)),
    reviewCount: doctor.reviewCount,
    allowsAudio: doctor.allowsAudio,
    allowsVideo: doctor.allowsVideo,
    allowsChat: doctor.allowsChat,
    avgResponseMins: doctor.avgResponseMins,
    clinics: doctor.clinicAssignments.map((c) => ({
      id: c.clinic.id,
      name: c.clinic.name,
      address: c.clinic.address,
      city: c.clinic.city,
      state: c.clinic.state,
      phone: c.clinic.phone,
      latitude: c.clinic.latitude,
      longitude: c.clinic.longitude,
      isPrimary: c.isPrimary,
      openingHours: c.clinic.openingHours,
    })),
    reviews: doctor.reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt,
      patientName: anonymizeName(r.patient.user.fullName),
    })),
    ratingBreakdown: [1, 2, 3, 4, 5].map((star) => ({
      star,
      count: ratingBreakdown.find((r) => r.rating === star)?._count._all ?? 0,
    })),
    nextAvailable,
  };
}

function anonymizeName(name: string): string {
  const parts = name.split(" ");
  return `${parts[0]} ${"•".repeat(1)}`.trim();
}

/** Doctor's own profile (used by the doctor portal). */
export async function getDoctorOwnProfile(doctorUserId: string) {
  const doctor = await prisma.doctor.findUnique({
    where: { userId: doctorUserId },
    include: { ...doctorInclude, qualifications: true, user: { select: { fullName: true, avatarUrl: true, email: true, phone: true } } },
  });
  if (!doctor) throw AppError.notFound("Doctor profile not found");
  return doctor;
}

export async function updateDoctorOwnProfile(
  doctorUserId: string,
  data: {
    bio?: string;
    languages?: string[];
    consultationFee?: number;
    onlineFee?: number;
    allowsAudio?: boolean;
    allowsVideo?: boolean;
    allowsChat?: boolean;
    qualification?: string;
    experienceYears?: number;
  }
) {
  const doctor = await prisma.doctor.findUnique({ where: { userId: doctorUserId } });
  if (!doctor) throw AppError.notFound("Doctor profile not found");

  return prisma.doctor.update({
    where: { id: doctor.id },
    data: {
      ...(data.bio !== undefined ? { bio: data.bio } : {}),
      ...(data.languages !== undefined ? { languages: data.languages } : {}),
      ...(data.consultationFee !== undefined ? { consultationFee: data.consultationFee } : {}),
      ...(data.onlineFee !== undefined ? { onlineFee: data.onlineFee } : {}),
      ...(data.allowsAudio !== undefined ? { allowsAudio: data.allowsAudio } : {}),
      ...(data.allowsVideo !== undefined ? { allowsVideo: data.allowsVideo } : {}),
      ...(data.allowsChat !== undefined ? { allowsChat: data.allowsChat } : {}),
      ...(data.qualification !== undefined ? { qualification: data.qualification } : {}),
      ...(data.experienceYears !== undefined ? { experienceYears: data.experienceYears } : {}),
    },
  });
}
