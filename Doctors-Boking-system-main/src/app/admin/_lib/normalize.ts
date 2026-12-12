/**
 * Normalizers for the admin portal.
 *
 * docs/API.md pins the envelope, the pagination shape and the query/body
 * contracts, but it does not spell out every admin payload field (see the
 * "contract gaps" list in the hand-off notes). These helpers therefore pick
 * the first *present* key from a small documented-alias set — they never
 * invent a value: absent numbers stay `null` and render as "—" in the UI.
 */

export type Rec = Record<string, unknown>;

export function rec(value: unknown): Rec {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Rec)
    : {};
}

export function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function listFrom(source: Rec, ...keys: string[]): unknown[] {
  for (const key of keys) {
    const found = list(source[key]);
    if (found.length > 0) return found;
  }
  return [];
}

export function str(source: Rec, ...keys: string[]): string | null {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "string" && value.length > 0) return value;
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return null;
}

export function num(source: Rec, ...keys: string[]): number | null {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
      return Number(value);
    }
  }
  return null;
}

export function bool(source: Rec, ...keys: string[]): boolean | null {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "boolean") return value;
    if (value === "true" || value === 1) return true;
    if (value === "false" || value === 0) return false;
  }
  return null;
}

function childStr(source: Rec, child: string, ...keys: string[]): string | null {
  return str(rec(source[child]), ...keys);
}

function childNum(source: Rec, child: string, ...keys: string[]): number | null {
  return num(rec(source[child]), ...keys);
}

/** Flat key first (so `{ users: 40 }` wins), then nested `{ users: { total } }`. */
function count(source: Rec, flatKeys: string[], child: string, ...childKeys: string[]): number | null {
  return num(source, ...flatKeys) ?? childNum(source, child, ...childKeys);
}

// ── list envelope ────────────────────────────────────────────────────────

/**
 * Row array from any list response: a bare array (`GET /admin/reviews`) or a
 * `{ data: [...] }` / `{ items: [...] }` envelope (`GET /admin/doctors`).
 */
export function extractRows(response: unknown): unknown[] {
  if (Array.isArray(response)) return response;
  return listFrom(rec(response), "data", "items", "rows", "results");
}

export function toPaged<T>(response: unknown, map: (raw: unknown) => T): {
  data: T[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
} {
  const source = rec(response);
  const rows = extractRows(response);
  const page = rec(source.pagination);
  const data = rows.map(map);
  const limit = num(page, "limit") ?? (data.length > 0 ? data.length : 20);
  return {
    data,
    pagination: {
      page: num(page, "page") ?? 1,
      limit,
      total: num(page, "total") ?? data.length,
      totalPages: num(page, "totalPages") ?? (data.length > 0 ? 1 : 0),
    },
  };
}

// ── doctors ──────────────────────────────────────────────────────────────

export function toDoctorRow(raw: unknown): import("./types").AdminDoctorRow {
  const r = rec(raw);
  const user = rec(r.user);
  const spec = rec(r.specialization);
  return {
    id: str(r, "id", "doctorId") ?? "",
    fullName: str(r, "fullName", "name") ?? str(user, "fullName") ?? "—",
    email: str(r, "email") ?? str(user, "email"),
    phone: str(r, "phone") ?? str(user, "phone"),
    avatarUrl: str(r, "avatarUrl") ?? str(user, "avatarUrl"),
    specializationId: str(spec, "id") ?? str(r, "specializationId"),
    specializationName: str(spec, "name") ?? str(r, "specializationName", "specialization"),
    qualification: str(r, "qualification", "qualifications"),
    medicalRegNo: str(r, "medicalRegNo", "medicalRegNumber", "registrationNo", "regNo"),
    experienceYears: num(r, "experienceYears", "experience"),
    consultationFee: num(r, "consultationFee", "fee", "onlineFee"),
    onlineFee: num(r, "onlineFee"),
    rating: num(r, "rating", "avgRating"),
    reviewCount: num(r, "reviewCount", "reviewsCount", "totalReviews"),
    status: str(r, "status"),
    verifiedAt: str(r, "verifiedAt"),
    createdAt: str(r, "createdAt", "joinedAt"),
    city: str(r, "city") ?? childStr(rec(r.clinic), "clinic", "city"),
  };
}

export function toDoctorDetail(raw: unknown): import("./types").AdminDoctorDetail {
  const r = rec(raw);
  const user = rec(r.user);
  const spec = rec(r.specialization);
  const status = str(r, "status");
  const qualifications = list(r.qualifications).map((entry) => {
    const q = rec(entry);
    return {
      id: str(q, "id") ?? "",
      degree: str(q, "degree", "name") ?? "—",
      institution: str(q, "institution", "institute", "college") ?? null,
      year: num(q, "year") ?? null,
    };
  });
  const reviews = list(r.reviews).map((entry) => {
    const review = rec(entry);
    const patient = rec(review.patient);
    return {
      id: str(review, "id") ?? "",
      rating: num(review, "rating") ?? 0,
      comment: str(review, "comment", "body"),
      createdAt: str(review, "createdAt"),
      patientName:
        str(review, "patientName") ?? str(patient, "fullName", "name") ?? childStr(patient, "user", "fullName"),
    };
  });
  return {
    id: str(r, "id", "doctorId") ?? "",
    fullName: str(r, "fullName", "name") ?? str(user, "fullName", "name") ?? "—",
    avatarUrl: str(r, "avatarUrl") ?? str(user, "avatarUrl"),
    email: str(r, "email") ?? str(user, "email"),
    phone: str(r, "phone") ?? str(user, "phone"),
    status,
    // The admin list row has no `verified` flag — `status === "VERIFIED"` is
    // the same state the API uses, so it is reported, never guessed.
    verified: bool(r, "verified", "isVerified") ?? status === "VERIFIED",
    verifiedAt: str(r, "verifiedAt"),
    createdAt: str(r, "createdAt") ?? str(user, "createdAt"),
    medicalRegNo: str(r, "medicalRegNo", "medicalRegNumber", "registrationNo", "regNo"),
    issuingAuthority: str(r, "issuingAuthority"),
    qualification: str(r, "qualification") ?? "",
    qualifications,
    experienceYears: num(r, "experienceYears", "experience") ?? 0,
    gender: str(r, "gender"),
    languages: list(r.languages).filter((v): v is string => typeof v === "string"),
    bio: str(r, "bio"),
    specialization:
      str(spec, "id") || str(spec, "name")
        ? { id: str(spec, "id") ?? "", name: str(spec, "name") ?? "—", slug: str(spec, "slug") ?? "" }
        : null,
    consultationFee: num(r, "consultationFee"),
    onlineFee: num(r, "onlineFee"),
    rating: num(r, "rating", "avgRating") ?? 0,
    reviewCount: num(r, "reviewCount", "reviewsCount") ?? 0,
    clinics: list(r.clinics) as import("./types").AdminDoctorDetail["clinics"],
    reviews,
  };
}

// ── patients ─────────────────────────────────────────────────────────────

export function toPatientRow(raw: unknown): import("./types").AdminPatientRow {
  const r = rec(raw);
  const user = rec(r.user);
  const profile = rec(r.patient ?? r.profile);
  const dob = str(profile, "dateOfBirth", "dob") ?? str(r, "dateOfBirth");
  let age = num(r, "age") ?? num(profile, "age");
  if (age === null && dob) {
    const parsed = new Date(dob.slice(0, 10));
    if (!Number.isNaN(parsed.getTime())) {
      const now = new Date();
      let computed = now.getFullYear() - parsed.getFullYear();
      const beforeBirthday =
        now.getMonth() < parsed.getMonth() ||
        (now.getMonth() === parsed.getMonth() && now.getDate() < parsed.getDate());
      if (beforeBirthday) computed -= 1;
      age = computed >= 0 && computed < 130 ? computed : null;
    }
  }
  const userId = str(r, "userId") ?? str(user, "id") ?? str(r, "id");
  return {
    userId: userId && userId.length > 0 ? userId : null,
    fullName: str(r, "fullName", "name") ?? str(user, "fullName") ?? "—",
    email: str(r, "email") ?? str(user, "email") ?? "—",
    phone: str(r, "phone") ?? str(user, "phone"),
    status: str(r, "status") ?? str(user, "status"),
    role: str(r, "role") ?? str(user, "role"),
    emailVerified: bool(r, "emailVerified") ?? bool(user, "emailVerified"),
    gender: str(profile, "gender") ?? str(r, "gender"),
    age,
    city: str(profile, "city") ?? str(r, "city"),
    appointmentCount: num(r, "appointmentCount", "appointments", "totalAppointments"),
    lastVisitAt: str(r, "lastVisitAt", "lastAppointmentAt"),
    createdAt: str(r, "createdAt") ?? str(user, "createdAt"),
  };
}

// ── appointments ─────────────────────────────────────────────────────────

export function toAppointmentRow(raw: unknown): import("./types").AdminAppointmentRow {
  const r = rec(raw);
  const doctor = rec(r.doctor);
  const patient = rec(r.patient);
  const clinic = rec(r.clinic);
  const payment = rec(r.payment);
  return {
    id: str(r, "id") ?? "",
    date: str(r, "date") ?? "",
    startTime: str(r, "startTime") ?? "",
    endTime: str(r, "endTime") ?? "",
    mode: str(r, "mode"),
    status: str(r, "status") as import("./types").AdminAppointmentRow["status"],
    reason: str(r, "reason"),
    createdAt: str(r, "createdAt") ?? "",
    doctorName: str(doctor, "fullName", "name"),
    doctorSpec: str(doctor, "specialization") ?? childStr(doctor, "specialization", "name"),
    patientName: str(patient, "fullName", "name"),
    patientEmail: str(patient, "email"),
    clinicName: str(clinic, "name"),
    amount: num(payment, "amount") ?? num(r, "amount"),
    paymentStatus: str(payment, "status") as import("./types").AdminAppointmentRow["paymentStatus"],
  };
}

// ── money ────────────────────────────────────────────────────────────────

export function toPaymentRow(raw: unknown): import("./types").AdminPaymentRow {
  const r = rec(raw);
  const appointment = rec(r.appointment);
  const user = rec(r.user ?? r.payer ?? r.patient);
  return {
    id: str(r, "id", "paymentId") ?? "",
    appointmentId: str(r, "appointmentId") ?? str(appointment, "id"),
    payerId: str(r, "userId", "payerId", "patientId"),
    provider: str(r, "provider"),
    orderId: str(r, "orderId", "order_id"),
    gatewayId: str(r, "paymentId", "gatewayId", "transactionId"),
    amount: num(r, "amount"),
    currency: str(r, "currency") ?? "INR",
    status: str(r, "status"),
    paidAt: str(r, "paidAt"),
    createdAt: str(r, "createdAt"),
    payerName: str(user, "fullName", "name") ?? childStr(appointment, "appointment", "patientName"),
  };
}

export function toRefundRow(raw: unknown): import("./types").AdminRefundRow {
  const r = rec(raw);
  const payment = rec(r.payment);
  const appointment = rec(payment.appointment);
  return {
    id: str(r, "id", "refundId") ?? "",
    paymentId: str(r, "paymentId") ?? str(payment, "id"),
    appointmentId: str(r, "appointmentId") ?? str(appointment, "id") ?? childStr(payment, "appointment", "id"),
    orderId: str(r, "orderId") ?? str(payment, "orderId"),
    amount: num(r, "amount") ?? num(payment, "amount"),
    status: str(r, "status"),
    reason: str(r, "reason"),
    providerRef: str(r, "providerRef"),
    requestedAt: str(r, "requestedAt", "createdAt"),
    processedAt: str(r, "processedAt"),
  };
}

// ── reviews ──────────────────────────────────────────────────────────────

export function toReviewRow(raw: unknown): import("./types").AdminReviewRow {
  const r = rec(raw);
  const doctor = rec(r.doctor);
  const patient = rec(r.patient);
  const appointment = rec(r.appointment);
  // The admin payload nests the name one level deeper: `doctor.user.fullName`.
  const doctorUser = rec(doctor.user);
  const patientUser = rec(patient.user);
  return {
    id: str(r, "id") ?? "",
    rating: num(r, "rating"),
    comment: str(r, "comment", "body"),
    status: str(r, "status"),
    createdAt: str(r, "createdAt"),
    patientName:
      str(patient, "fullName", "name") ??
      str(patientUser, "fullName", "name") ??
      str(r, "patientName"),
    doctorName:
      str(doctor, "fullName", "name") ??
      str(doctorUser, "fullName", "name") ??
      str(r, "doctorName"),
    doctorId: str(doctor, "id") ?? str(r, "doctorId"),
    appointmentId: str(r, "appointmentId") ?? str(appointment, "id"),
  };
}

// ── catalog ──────────────────────────────────────────────────────────────

export function toClinicRow(raw: unknown): import("./types").AdminClinicRow {
  const r = rec(raw);
  return {
    id: str(r, "id") ?? "",
    name: str(r, "name") ?? "—",
    address: str(r, "address"),
    city: str(r, "city"),
    state: str(r, "state"),
    postalCode: str(r, "postalCode", "pincode"),
    phone: str(r, "phone"),
    openingHours: str(r, "openingHours"),
    createdAt: str(r, "createdAt"),
  };
}

export function toSpecializationRow(raw: unknown): import("./types").AdminSpecializationRow {
  const r = rec(raw);
  return {
    id: str(r, "id") ?? "",
    name: str(r, "name") ?? "—",
    slug: str(r, "slug"),
    description: str(r, "description"),
    icon: str(r, "icon"),
    sortOrder: num(r, "sortOrder"),
    active: bool(r, "active"),
    createdAt: str(r, "createdAt"),
  };
}

// ── audit ────────────────────────────────────────────────────────────────

export function toAuditRow(raw: unknown): import("./types").AdminAuditRow {
  const r = rec(raw);
  const actor = rec(r.actor);
  const metadata = rec(r.metadata);
  return {
    id: str(r, "id") ?? "",
    action: str(r, "action") ?? "—",
    resource: str(r, "resource"),
    resourceId: str(r, "resourceId"),
    actorId: str(r, "actorId") ?? str(actor, "id"),
    actorName: str(actor, "fullName", "name") ?? str(r, "actorName") ?? str(r, "actorEmail"),
    ip: str(r, "ip", "ipAddress"),
    createdAt: str(r, "createdAt", "timestamp"),
    metadata: Object.keys(metadata).length > 0 ? metadata : null,
  };
}

// ── AI usage ─────────────────────────────────────────────────────────────

/**
 * `GET /admin/ai/usage` → flat counters + `modelUsage[]` + `popularFeatures[]`.
 * The payload has no provider dimension and no per-row latency, so rows only
 * carry what was actually reported.
 */
export function toAiUsage(raw: unknown): import("./types").AiUsagePayload {
  const source = rec(raw);
  const tokens = rec(source.tokenUsage);

  const requests = num(source, "totalRequests", "requests", "calls");
  const errors = num(source, "errors", "failed", "errorCount");
  const promptTokens = num(tokens, "prompt", "input", "promptTokens");
  const completionTokens = num(tokens, "completion", "output", "completionTokens");

  const rows: import("./types").AiUsageRow[] = listFrom(
    source,
    "modelUsage",
    "models",
    "byModel",
    "modelUsageRows"
  ).map((entry, index) => {
    const r = rec(entry);
    const prompt = num(r, "promptTokens", "inputTokens");
    const completion = num(r, "completionTokens", "outputTokens");
    const rowRequests = num(r, "requests", "count", "calls", "totalRequests");
    return {
      id: str(r, "model", "id") ?? `model-${index}`,
      model: str(r, "model", "modelId", "name") ?? "—",
      requests: rowRequests,
      promptTokens: prompt,
      completionTokens: completion,
      totalTokens:
        num(r, "totalTokens", "tokens") ??
        (prompt !== null || completion !== null ? (prompt ?? 0) + (completion ?? 0) : null),
      requestShare:
        rowRequests !== null && requests !== null && requests > 0
          ? (rowRequests / requests) * 100
          : null,
    };
  });

  const features: import("./types").AiFeatureRow[] = listFrom(
    source,
    "popularFeatures",
    "features",
    "byFeature"
  ).map((entry, index) => {
    const r = rec(entry);
    return {
      id: str(r, "feature", "id") ?? `feature-${index}`,
      feature: str(r, "feature", "name", "label") ?? "—",
      count: num(r, "count", "requests", "total"),
    };
  });

  const rowTokens = rows.reduce<number | null>(
    (total, row) => (row.totalTokens === null ? total : (total ?? 0) + row.totalTokens),
    null
  );

  const summary: import("./types").AiUsageSummary = {
    requests,
    requestsToday: num(source, "requestsToday", "today", "requestsLast24h"),
    tokens:
      num(source, "totalTokens", "tokens") ??
      (promptTokens !== null || completionTokens !== null
        ? (promptTokens ?? 0) + (completionTokens ?? 0)
        : rowTokens),
    avgLatencyMs: num(source, "avgResponseMs", "avgLatencyMs", "avgLatency", "latencyMs"),
    errors,
    errorRate:
      errors !== null && requests !== null && requests > 0 ? (errors / requests) * 100 : null,
  };

  return { rows, features, summary };
}

// ── dashboard / analytics ────────────────────────────────────────────────

/**
 * `GET /admin/dashboard` returns a flat counter block:
 * `{ totalPatients, totalDoctors, verifiedDoctors, todayAppointments,
 *    completedAppointments, pendingAppointments, revenue, aiRequests }`.
 * The alias sets keep the normalizer tolerant of a rename, but no value is
 * ever synthesised — an unreported counter stays null and renders "—".
 */
export function toDashboard(raw: unknown): import("./types").DashboardPayload {
  const source = rec(raw);
  const statsSource = rec(source.kpis ?? source.stats ?? source.metrics ?? source);

  const totalDoctors = count(statsSource, ["totalDoctors", "doctorsTotal", "doctorCount"], "doctors", "total");
  const verifiedDoctors = count(statsSource, ["verifiedDoctors", "doctorsVerified"], "doctors", "verified");

  const stats: import("./types").DashboardStats = {
    totalPatients: count(statsSource, ["totalPatients", "patientsTotal", "patientCount"], "patients", "total"),
    totalDoctors,
    verifiedDoctors,
    pendingDoctors:
      totalDoctors !== null && verifiedDoctors !== null
        ? Math.max(0, totalDoctors - verifiedDoctors)
        : count(statsSource, ["pendingDoctors", "doctorsPending"], "doctors", "pending"),
    todayAppointments: count(
      statsSource,
      ["todayAppointments", "appointmentsToday", "todaysAppointments"],
      "appointments",
      "today"
    ),
    completedAppointments: count(
      statsSource,
      ["completedAppointments", "appointmentsCompleted"],
      "appointments",
      "completed"
    ),
    pendingAppointments: count(
      statsSource,
      ["pendingAppointments", "appointmentsPending"],
      "appointments",
      "pending"
    ),
    revenue: count(statsSource, ["revenue", "revenueTotal", "totalRevenue", "grossRevenue"], "revenue", "total"),
    aiRequests: count(statsSource, ["aiRequests", "requestsAi", "aiRequestCount"], "ai", "requests"),
  };

  const activity = listFrom(
    source,
    "recentActivity",
    "activity",
    "recent",
    "events",
    "timeline",
    "audit"
  ).map((entry, index) => {
    const item = rec(entry);
    return {
      id: str(item, "id") ?? `activity-${index}`,
      text: str(item, "message", "title", "text", "label", "description", "action") ?? "—",
      kind: str(item, "kind", "type", "action", "resource"),
      at: str(item, "createdAt", "timestamp", "date"),
    };
  });

  return { stats, activity };
}

/**
 * `GET /admin/analytics` → `{ appointmentsByDay, revenueByDay,
 * newPatientsByDay, newDoctorsByDay, appointmentStatus, cancellationRate,
 * specialtyDistribution }`. Every series below is one of those arrays,
 * untouched apart from picking the label/value keys the endpoint uses.
 */
export function toAnalytics(raw: unknown): import("./types").AnalyticsPayload {
  const source = rec(raw);

  const toSeries = (keys: string[]): import("./types").SeriesPoint[] => {
    const points: import("./types").SeriesPoint[] = [];
    listFrom(source, ...keys).forEach((entry, index) => {
      const item = rec(entry);
      const value = num(item, "count", "total", "appointments", "amount", "value");
      if (value === null) return;
      points.push({ label: str(item, "date", "day", "label", "name") ?? `#${index + 1}`, count: value });
    });
    return points;
  };

  const series = toSeries(["appointmentsOverTime", "appointmentsByDay", "appointmentsByDate", "byDay", "timeline", "series"]);
  const revenueSeries = toSeries(["revenueByDay", "revenueOverTime", "revenueSeries"]);

  const specialties: import("./types").SpecialtySlice[] = [];
  listFrom(
    source,
    "specialtyDistribution",
    "specialties",
    "bySpecialization",
    "bySpecialty",
    "specializationDistribution",
    "specializations"
  ).forEach((entry, index) => {
    const item = rec(entry);
    const countValue = num(item, "count", "total", "doctors", "doctorCount", "value");
    if (countValue === null) return;
    specialties.push({
      name: str(item, "name", "specialty", "specialization", "label") ?? `#${index + 1}`,
      count: countValue,
    });
  });

  const statusSlices: import("./types").StatusSlice[] = [];
  listFrom(source, "appointmentStatus", "statusBreakdown", "byStatus").forEach((entry) => {
    const item = rec(entry);
    const countValue = num(item, "count", "total", "appointments");
    if (countValue === null) return;
    statusSlices.push({
      status: str(item, "status", "name", "label") ?? "—",
      count: countValue,
      share: num(item, "share", "percent", "ratio"),
    });
  });

  const cancellationRate = num(source, "cancellationRate", "cancelledRate", "cancellationRatePct");

  return { series, revenueSeries, specialties, statusSlices, cancellationRate };
}

// ── settings ─────────────────────────────────────────────────────────────

export function toSettings(raw: unknown): import("./types").AdminSettings {
  const outer = rec(raw);
  const s = rec(outer.settings ?? outer.data ?? raw);
  return {
    platformName: str(s, "platformName", "platform_name", "name"),
    emergencyNumber: str(s, "emergencyNumber", "emergency_number", "emergency"),
    demoMode: bool(s, "demoMode", "demo_mode", "demo"),
    maintenanceMode: bool(s, "maintenanceMode", "maintenance_mode", "maintenance", "maintenanceEnabled"),
  };
}

export function toProviderInfo(raw: unknown): import("./types").ProviderInfo {
  const s = rec(raw);
  return {
    paymentProvider: str(s, "paymentProvider"),
    aiProvider: str(s, "aiProvider"),
    videoProvider: str(s, "videoProvider"),
    mapProvider: str(s, "mapProvider"),
    emailProvider: str(s, "emailProvider", "mailProvider", "email"),
    currency: str(s, "currency"),
    timezone: str(s, "timezone"),
  };
}

// ── client-side paging ───────────────────────────────────────────────────

export interface ClientPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/**
 * `GET /admin/reviews`, `/admin/specializations`, `/admin/clinics` and
 * `/admin/refunds` answer with a bare array of *everything* and ignore
 * `page` / `limit` / `q` / `status` (verified against the running API — see
 * the contract-gap list). Rendering filter chips that silently do nothing
 * would be fake UI, so those tables fetch once and page/filter here instead;
 * the pagination object is computed only from rows the API really sent.
 */
export function clientPage<T>(
  rows: T[],
  page: number,
  limit: number
): { rows: T[]; pagination: ClientPagination } {
  const total = rows.length;
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  const safePage = Math.min(Math.max(page, 1), Math.max(totalPages, 1));
  const start = (safePage - 1) * limit;
  return {
    rows: rows.slice(start, start + limit),
    pagination: { page: safePage, limit, total, totalPages },
  };
}

/** Case-insensitive "does this row contain the search text" over given fields. */
export function matchesQuery<T>(row: T, query: string, fields: string[]): boolean {
  const needle = query.trim().toLowerCase();
  if (needle.length === 0) return true;
  const source = rec(row);
  return fields.some((field) => (str(source, field) ?? "").toLowerCase().includes(needle));
}
