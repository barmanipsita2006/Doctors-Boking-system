/**
 * View models rendered by the admin portal.
 *
 * Every field is optional-tolerant (`| null`): docs/API.md documents the
 * endpoints and the envelope, but not the full payload of the admin-specific
 * resources, so the normalizers in `normalize.ts` only ever surface values the
 * API actually sent — a missing number renders as "—", never as a guess.
 */
import type { RefundStatus } from "@mediai/shared-types";
import type {
  AppointmentStatus,
  ConsultationMode,
  DoctorClinicDto,
  DoctorQualificationDto,
  Pagination,
  PaymentStatus,
} from "@/lib/types";

export interface Paged<T> {
  data: T[];
  pagination: Pagination;
}

// ── Doctors (verification queue) ─────────────────────────────────────────

export interface AdminDoctorRow {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
  specializationId: string | null;
  specializationName: string | null;
  qualification: string | null;
  medicalRegNo: string | null;
  experienceYears: number | null;
  consultationFee: number | null;
  onlineFee: number | null;
  rating: number | null;
  reviewCount: number | null;
  status: string | null;
  verifiedAt: string | null;
  createdAt: string | null;
  city: string | null;
}

/**
 * Reviews attached to a doctor profile. `GET /doctors/:id` returns
 * `{ id, rating, comment, createdAt, patientName }`; the admin fallback builds
 * the same shape out of `GET /admin/reviews` (nested `patient.user.fullName`).
 */
export interface AdminDoctorReview {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string | null;
  patientName: string | null;
}

export interface AdminDoctorDetail {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  email: string | null;
  phone: string | null;
  status: string | null;
  verified: boolean;
  verifiedAt: string | null;
  createdAt: string | null;
  medicalRegNo: string | null;
  issuingAuthority: string | null;
  qualification: string;
  qualifications: DoctorQualificationDto[];
  experienceYears: number;
  gender: string | null;
  languages: string[];
  bio: string | null;
  specialization: { id: string; name: string; slug: string } | null;
  consultationFee: number | null;
  onlineFee: number | null;
  rating: number;
  reviewCount: number;
  clinics: DoctorClinicDto[];
  reviews: AdminDoctorReview[];
}

// ── Patients ─────────────────────────────────────────────────────────────

export interface AdminPatientRow {
  /** Used as the path segment for `PATCH /admin/users/:id/status` when present. */
  userId: string | null;
  fullName: string;
  email: string;
  phone: string | null;
  status: string | null;
  role: string | null;
  emailVerified: boolean | null;
  gender: string | null;
  age: number | null;
  city: string | null;
  appointmentCount: number | null;
  lastVisitAt: string | null;
  createdAt: string | null;
}

// ── Appointments ─────────────────────────────────────────────────────────

export interface AdminAppointmentRow {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  mode: ConsultationMode | string | null;
  status: AppointmentStatus | null;
  reason: string | null;
  createdAt: string;
  doctorName: string | null;
  doctorSpec: string | null;
  patientName: string | null;
  patientEmail: string | null;
  clinicName: string | null;
  amount: number | null;
  paymentStatus: PaymentStatus | null;
}

// ── Money ────────────────────────────────────────────────────────────────

export interface AdminPaymentRow {
  id: string;
  appointmentId: string | null;
  /** `userId` on the payment row — used to resolve a payer name client-side. */
  payerId: string | null;
  provider: string | null;
  orderId: string | null;
  gatewayId: string | null;
  amount: number | null;
  currency: string | null;
  status: PaymentStatus | string | null;
  paidAt: string | null;
  createdAt: string | null;
  payerName: string | null;
}

export interface AdminRefundRow {
  id: string;
  paymentId: string | null;
  appointmentId: string | null;
  orderId: string | null;
  amount: number | null;
  status: RefundStatus | string | null;
  reason: string | null;
  providerRef: string | null;
  requestedAt: string | null;
  processedAt: string | null;
}

// ── Reviews ──────────────────────────────────────────────────────────────

export interface AdminReviewRow {
  id: string;
  rating: number | null;
  comment: string | null;
  status: string | null;
  createdAt: string | null;
  patientName: string | null;
  doctorName: string | null;
  doctorId: string | null;
  appointmentId: string | null;
}

// ── Catalog ──────────────────────────────────────────────────────────────

/**
 * `GET /admin/specializations` row. The admin payload carries
 * `sortOrder`/`active`/`icon` but — unlike the public catalog endpoint —
 * no `doctorCount`, so that column is deliberately not rendered.
 */
export interface AdminSpecializationRow {
  id: string;
  name: string;
  slug: string | null;
  description: string | null;
  icon: string | null;
  sortOrder: number | null;
  active: boolean | null;
  createdAt: string | null;
}

/**
 * `GET /admin/clinics` row — the admin payload has no doctor/specialty
 * aggregates, so only address + contact fields are modelled here.
 */
export interface AdminClinicRow {
  id: string;
  name: string;
  address: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  phone: string | null;
  openingHours: string | null;
  createdAt: string | null;
}

// ── Audit ────────────────────────────────────────────────────────────────

export interface AdminAuditRow {
  id: string;
  action: string;
  resource: string | null;
  resourceId: string | null;
  actorId: string | null;
  actorName: string | null;
  ip: string | null;
  createdAt: string | null;
  metadata: Record<string, unknown> | null;
}

// ── AI usage ─────────────────────────────────────────────────────────────

/**
 * `GET /admin/ai/usage` reports a flat summary plus a per-model breakdown —
 * there is no provider dimension in the payload, so rows are keyed by model.
 */
export interface AiUsageRow {
  id: string;
  model: string;
  requests: number | null;
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
  /** Share of `totalRequests`, in percent — derived from two API numbers. */
  requestShare: number | null;
}

export interface AiUsageSummary {
  requests: number | null;
  requestsToday: number | null;
  tokens: number | null;
  avgLatencyMs: number | null;
  errors: number | null;
  /** `errors / requests`, in percent — derived, null when requests are unknown. */
  errorRate: number | null;
}

export interface AiFeatureRow {
  id: string;
  feature: string;
  count: number | null;
}

export interface AiUsagePayload {
  rows: AiUsageRow[];
  features: AiFeatureRow[];
  summary: AiUsageSummary;
}

// ── Dashboard / analytics ────────────────────────────────────────────────

/**
 * Exactly the fields `GET /admin/dashboard` returns — nothing else is
 * invented, so a null here renders as "—" rather than a made-up zero.
 */
export interface DashboardStats {
  totalPatients: number | null;
  totalDoctors: number | null;
  verifiedDoctors: number | null;
  /** Derived: `totalDoctors - verifiedDoctors` (both reported by the API). */
  pendingDoctors: number | null;
  todayAppointments: number | null;
  completedAppointments: number | null;
  pendingAppointments: number | null;
  revenue: number | null;
  aiRequests: number | null;
}

export interface DashboardActivity {
  id: string;
  text: string;
  kind: string | null;
  at: string | null;
}

export interface DashboardPayload {
  stats: DashboardStats;
  activity: DashboardActivity[];
}

export interface SeriesPoint {
  label: string;
  count: number;
}

export interface SpecialtySlice {
  name: string;
  count: number;
}

export interface StatusSlice {
  status: string;
  count: number;
  /** Fraction 0–1 exactly as reported by `appointmentStatus[].share`. */
  share: number | null;
}

export interface AnalyticsPayload {
  /** `appointmentsByDay` */
  series: SeriesPoint[];
  /** `revenueByDay` (amount per day) */
  revenueSeries: SeriesPoint[];
  /** `specialtyDistribution` */
  specialties: SpecialtySlice[];
  /** `appointmentStatus` */
  statusSlices: StatusSlice[];
  /** `cancellationRate`, 0–1 */
  cancellationRate: number | null;
}

// ── Settings ─────────────────────────────────────────────────────────────

export interface AdminSettings {
  platformName: string | null;
  emergencyNumber: string | null;
  demoMode: boolean | null;
  maintenanceMode: boolean | null;
}

export interface ProviderInfo {
  paymentProvider: string | null;
  aiProvider: string | null;
  videoProvider: string | null;
  mapProvider: string | null;
  emailProvider: string | null;
  currency: string | null;
  timezone: string | null;
}

// ── Misc ─────────────────────────────────────────────────────────────────

export interface ListQuery {
  page?: number;
  limit?: number;
  q?: string;
  status?: string;
  [key: string]: string | number | undefined;
}
