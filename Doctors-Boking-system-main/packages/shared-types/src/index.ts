/**
 * Shared domain types used by the API route handlers and all three UI surfaces.
 * These mirror prisma/schema.prisma — keep in sync.
 */

export type UserRole = "PATIENT" | "DOCTOR" | "ADMIN";
export type UserStatus = "ACTIVE" | "SUSPENDED" | "DELETED";
export type Gender = "MALE" | "FEMALE" | "OTHER" | "PREFER_NOT_TO_SAY";
export type DoctorStatus =
  | "PENDING_VERIFICATION"
  | "VERIFIED"
  | "REJECTED"
  | "SUSPENDED";
export type ConsultationMode = "IN_PERSON" | "VIDEO" | "AUDIO" | "CHAT";
export type AppointmentStatus =
  | "PENDING"
  | "CONFIRMED"
  | "COMPLETED"
  | "CANCELLED"
  | "REJECTED"
  | "NO_SHOW"
  | "RESCHEDULED";
export type PaymentStatus =
  | "CREATED"
  | "PAID"
  | "FAILED"
  | "REFUNDED"
  | "REFUND_PROCESSING"
  | "REFUND_FAILED";
export type RefundStatus = "REQUESTED" | "PROCESSING" | "REFUNDED" | "FAILED";

export type AIRequestFeatureType =
  | "ASSISTANT"
  | "DOCTOR_RECOMMENDATION"
  | "APPOINTMENT_SEARCH"
  | "APPOINTMENT_SUMMARY"
  | "DOCUMENT_SUMMARY"
  | "APPOINTMENT_PREP"
  | "DOCTOR_COPILOT"
  | "ADMIN_ANALYTICS"
  | "REVIEW_ANALYSIS";

/** Statuses that hold a slot (slotKey non-null → unique constraint active). */
export const ACTIVE_SLOT_STATUSES: readonly AppointmentStatus[] = [
  "PENDING",
  "CONFIRMED",
  "RESCHEDULED",
];

/** Valid appointment state machine transitions (§78). */
export const APPOINTMENT_TRANSITIONS: Record<
  AppointmentStatus,
  readonly AppointmentStatus[]
> = {
  PENDING: ["CONFIRMED", "CANCELLED", "REJECTED"],
  CONFIRMED: ["COMPLETED", "CANCELLED", "NO_SHOW", "RESCHEDULED"],
  COMPLETED: [],
  CANCELLED: [],
  REJECTED: [],
  NO_SHOW: [],
  RESCHEDULED: ["CONFIRMED", "CANCELLED"],
};

export function canTransition(
  from: AppointmentStatus,
  to: AppointmentStatus
): boolean {
  return APPOINTMENT_TRANSITIONS[from]?.includes(to) ?? false;
}

// ── API envelope (§37) ──

export interface ApiSuccess<T = unknown> {
  success: true;
  message: string;
  data: T;
}

export interface ApiError {
  success: false;
  message: string;
  error: { code: string; details?: unknown };
}

export type ApiResponse<T = unknown> = ApiSuccess<T> | ApiError;

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  pagination: Pagination;
}

// ── Error codes ──

export const ERROR_CODES = {
  VALIDATION_ERROR: "VALIDATION_ERROR",
  UNAUTHENTICATED: "UNAUTHENTICATED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",
  SLOT_UNAVAILABLE: "SLOT_UNAVAILABLE",
  RATE_LIMITED: "RATE_LIMITED",
  PAYMENT_FAILED: "PAYMENT_FAILED",
  INVALID_TRANSITION: "INVALID_TRANSITION",
  MAINTENANCE: "MAINTENANCE",
  INTERNAL: "INTERNAL",
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

// ── Domain DTOs (public shapes, no secrets) ──

export interface DoctorCardDto {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  specialization: { id: string; name: string; slug: string };
  qualification: string;
  experienceYears: number;
  gender: Gender;
  languages: string[];
  rating: number;
  reviewCount: number;
  consultationFee: number;
  onlineFee: number;
  status: DoctorStatus;
  city: string | null;
  clinicNames: string[];
  modes: ConsultationMode[];
  nextAvailable: { date: string; time: string } | null;
}

export interface DoctorSearchQuery {
  q?: string;
  specialization?: string;
  location?: string;
  minFee?: number;
  maxFee?: number;
  minRating?: number;
  experience?: number;
  gender?: Gender;
  language?: string;
  consultationType?: ConsultationMode;
  date?: string;
  sort?: "relevance" | "rating" | "experience" | "fee_asc" | "fee_desc" | "availability";
  page?: number;
  limit?: number;
}

export interface AppointmentDto {
  id: string;
  date: string; // YYYY-MM-DD (IST)
  startTime: string; // HH:MM (IST)
  endTime: string;
  mode: ConsultationMode;
  status: AppointmentStatus;
  reason: string | null;
  doctorNotes: string | null;
  meetingRoom: string | null;
  createdAt: string;
  doctor?: {
    id: string;
    fullName: string;
    specialization: string;
    avatarUrl: string | null;
    consultationFee: number;
  };
  patient?: {
    id: string;
    fullName: string;
    email: string;
    phone: string | null;
    age: number | null;
    gender: Gender;
  };
  clinic?: { id: string; name: string; address: string; city: string } | null;
  payment?: { id: string; amount: number; status: PaymentStatus } | null;
}

/** Structured search params the AI appointment assistant must produce (§7). */
export interface AiSearchParams {
  specialty: string;
  location: string;
  date: string;
  timeRange: string;
  maxFee: number | null;
  mode: "any" | ConsultationMode;
}
