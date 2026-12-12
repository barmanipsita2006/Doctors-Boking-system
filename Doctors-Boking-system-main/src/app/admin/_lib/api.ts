/**
 * Admin portal API surface — thin wrappers over the shared axios client
 * (`src/lib/api.ts` handles the envelope, cookie auth and the single
 * 401 → POST /auth/refresh → retry dance).
 *
 * Every function codes strictly to docs/API.md; payloads are pushed through
 * the normalizers because the admin field names are not fully specified there.
 */
import type { DoctorStatus, UserStatus } from "@mediai/shared-types";
import { http, type Envelope } from "@/lib/api";
import { getErrorCode } from "@/lib/errors";
import type {
  AdminClinicRow,
  AdminDoctorDetail,
  AdminDoctorRow,
  AdminRefundRow,
  AdminReviewRow,
  AdminSpecializationRow,
  ListQuery,
  Paged,
} from "./types";
import {
  extractRows,
  rec,
  str,
  toAnalytics,
  toAiUsage,
  toAppointmentRow,
  toAuditRow,
  toClinicRow,
  toDashboard,
  toDoctorDetail,
  toDoctorRow,
  toPaged,
  toPatientRow,
  toPaymentRow,
  toProviderInfo,
  toRefundRow,
  toReviewRow,
  toSettings,
  toSpecializationRow,
} from "./normalize";

type Params = Record<string, string | number | undefined>;

function clean(params: Params): Params {
  const out: Params = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && `${value}`.length > 0) out[key] = value;
  }
  return out;
}

// ── session ──────────────────────────────────────────────────────────────

export async function login(email: string, password: string) {
  return http.post<import("@/lib/types").LoginResponse>("/auth/login", { email, password });
}

export function fetchMe() {
  return http.get<import("@/lib/types").SessionUser>("/auth/me");
}

export function logout() {
  return http.post<unknown>("/auth/logout");
}

// ── dashboard ────────────────────────────────────────────────────────────

export function fetchDashboard() {
  return http.get<unknown>("/admin/dashboard").then(toDashboard);
}

export function fetchAnalytics() {
  return http.get<unknown>("/admin/analytics").then(toAnalytics);
}

// ── doctors ──────────────────────────────────────────────────────────────

export function fetchDoctors(query: ListQuery): Promise<Paged<AdminDoctorRow>> {
  return http
    .get<unknown>("/admin/doctors", { params: clean(query) })
    .then((response) => toPaged(response, toDoctorRow));
}

/**
 * There is no `GET /admin/doctors/:id` in this backend (docs/API.md lists only
 * `GET /admin/doctors?status=&q=`), and `GET /doctors/:id` 404s for doctors
 * that are not VERIFIED yet. The fallback chain is therefore:
 *
 *   1. admin detail route  — used if it ever ships;
 *   2. public profile      — full payload (clinics, reviews) for VERIFIED doctors;
 *   3. admin queue scan    — `GET /admin/doctors?limit=100` filtered client-side
 *                            for PENDING/REJECTED doctors, with this doctor's
 *                            reviews pulled from `GET /admin/reviews`.
 */
export async function fetchDoctorDetail(id: string): Promise<AdminDoctorDetail> {
  const isMissing = (error: unknown): boolean =>
    (error as { status?: number }).status === 404 || getErrorCode(error) === "NOT_FOUND";

  let lastMissing: unknown = null;

  try {
    return toDoctorDetail(await http.get<unknown>(`/admin/doctors/${id}`));
  } catch (error) {
    if (!isMissing(error)) throw error;
    lastMissing = error;
  }

  try {
    return toDoctorDetail(await http.get<unknown>(`/doctors/${id}`));
  } catch (error) {
    if (!isMissing(error)) throw error;
    lastMissing = error;
  }

  const queue = await http.get<unknown>("/admin/doctors", { params: { limit: 100 } });
  const raw = extractRows(queue).find((entry) => str(rec(entry), "id", "doctorId") === id);
  if (!raw) throw lastMissing ?? new Error("Doctor not found");

  const detail = toDoctorDetail(raw);
  const reviews = await fetchReviews();
  detail.reviews = reviews
    .filter((review) => review.doctorId === id)
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))
    .map((review) => ({
      id: review.id,
      rating: review.rating ?? 0,
      comment: review.comment,
      createdAt: review.createdAt,
      patientName: review.patientName,
    }));
  return detail;
}

export function setDoctorStatus(id: string, status: DoctorStatus) {
  return http.patch<unknown>(`/admin/doctors/${id}/status`, { status });
}

// ── patients / users ─────────────────────────────────────────────────────

export function fetchPatients(query: ListQuery) {
  return http
    .get<unknown>("/admin/patients", { params: clean(query) })
    .then((response) => toPaged(response, toPatientRow));
}

export function setUserStatus(id: string, status: UserStatus) {
  return http.patch<unknown>(`/admin/users/${id}/status`, { status });
}

// ── appointments ─────────────────────────────────────────────────────────

export function fetchAppointments(query: ListQuery) {
  return http
    .get<unknown>("/admin/appointments", { params: clean(query) })
    .then((response) => toPaged(response, toAppointmentRow));
}

export function fetchAppointmentDetail(id: string) {
  return http.get<import("@/lib/types").AppointmentDetail>(`/appointments/${id}`);
}

export function setAppointmentStatus(id: string, status: string, note?: string) {
  return http.patch<unknown>(`/appointments/${id}/status`, note ? { status, note } : { status });
}

// ── payments / refunds ───────────────────────────────────────────────────

export function fetchPayments(query: ListQuery) {
  return http
    .get<unknown>("/admin/payments", { params: clean(query) })
    .then((response) => toPaged(response, toPaymentRow));
}

/**
 * `GET /admin/refunds` answers with a bare array (no pagination envelope) and
 * ignores `status`/`page`/`limit`, so the refund queue filters client-side.
 */
export function fetchRefunds(): Promise<AdminRefundRow[]> {
  return http
    .get<unknown>("/admin/refunds")
    .then((response) => extractRows(response).map(toRefundRow));
}

export function processRefund(id: string) {
  return http.post<unknown>(`/admin/refunds/${id}/process`);
}

// ── reviews ──────────────────────────────────────────────────────────────

/**
 * `GET /admin/reviews` ignores `q`/`status`/`page`/`limit` and always answers
 * with the full bare array — the moderation table filters and pages client-side.
 */
export function fetchReviews(): Promise<AdminReviewRow[]> {
  return http
    .get<unknown>("/admin/reviews")
    .then((response) => extractRows(response).map(toReviewRow));
}

export function setReviewStatus(id: string, status: "PENDING" | "APPROVED" | "REJECTED") {
  return http.patch<unknown>(`/admin/reviews/${id}/status`, { status });
}

// ── catalog ──────────────────────────────────────────────────────────────

/**
 * Both catalog endpoints answer with bare arrays and ignore `q`/`page`/`limit`
 * (verified against the running API), so the catalog tabs filter client-side.
 */
export function fetchSpecializations(): Promise<AdminSpecializationRow[]> {
  return http
    .get<unknown>("/admin/specializations")
    .then((response) => extractRows(response).map(toSpecializationRow));
}

export function createSpecialization(body: { name: string; description?: string }) {
  const payload: Record<string, unknown> = { name: body.name };
  if (body.description && body.description.trim().length > 0) payload.description = body.description.trim();
  return http.post<unknown>("/admin/specializations", payload);
}

export function deleteSpecialization(id: string) {
  return http.delete<unknown>(`/admin/specializations/${id}`);
}

export function fetchClinics(): Promise<AdminClinicRow[]> {
  return http
    .get<unknown>("/admin/clinics")
    .then((response) => extractRows(response).map(toClinicRow));
}

export interface ClinicInput {
  name: string;
  address: string;
  city: string;
  state: string;
  phone?: string;
  postalCode?: string;
}

export function createClinic(body: ClinicInput) {
  const payload: Record<string, unknown> = {
    name: body.name,
    address: body.address,
    city: body.city,
    state: body.state,
  };
  if (body.phone) payload.phone = body.phone;
  if (body.postalCode) payload.postalCode = body.postalCode;
  return http.post<unknown>("/admin/clinics", payload);
}

// ── settings ─────────────────────────────────────────────────────────────

export function fetchSettings() {
  return http.get<unknown>("/admin/settings").then(toSettings);
}

export interface SettingsPatch {
  platformName?: string;
  emergencyNumber?: string;
  demoMode?: boolean;
  maintenanceMode?: boolean;
}

/**
 * docs/API.md names `maintenance_mode` explicitly (snake case) while the
 * public settings payload is camelCase — the body follows the doc.
 */
export function saveSettings(patch: SettingsPatch) {
  const payload: Record<string, unknown> = {};
  if (patch.platformName !== undefined) payload.platformName = patch.platformName;
  if (patch.emergencyNumber !== undefined) payload.emergencyNumber = patch.emergencyNumber;
  if (patch.demoMode !== undefined) payload.demoMode = patch.demoMode;
  if (patch.maintenanceMode !== undefined) payload.maintenance_mode = patch.maintenanceMode;
  return http.put<unknown>("/admin/settings", payload).then((response) => toSettings(response));
}

export function fetchPublicSettings() {
  return http.get<unknown>("/settings/public").then(toProviderInfo);
}

// ── audit + AI ───────────────────────────────────────────────────────────

export function fetchAuditLogs(query: ListQuery) {
  return http
    .get<unknown>("/admin/audit-logs", { params: clean(query) })
    .then((response) => toPaged(response, (raw) => toAuditRow(raw)));
}

export function fetchAiUsage() {
  return http.get<unknown>("/admin/ai/usage").then(toAiUsage);
}

// ── notifications (bell) ─────────────────────────────────────────────────

export function fetchUnreadCount() {
  return http
    .get<import("@/lib/types").NotificationListResponse>("/notifications", {
      params: { unread: true, limit: 1 },
    })
    .then((response) => response.unreadCount ?? 0);
}

export function fetchRecentNotifications(limit = 8) {
  return http.get<import("@/lib/types").NotificationListResponse>("/notifications", {
    params: { limit },
  });
}

export function markAllRead() {
  return http.patch<unknown>("/notifications/read-all");
}

export type { Envelope };
