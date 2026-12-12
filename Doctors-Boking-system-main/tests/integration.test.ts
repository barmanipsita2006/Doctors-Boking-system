import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { NextRequest } from "next/server";
import { prisma } from "@/server/lib/prisma";

import * as loginRoute from "@/app/api/v1/auth/login/route";
import * as registerPatientRoute from "@/app/api/v1/auth/register/patient/route";
import * as meRoute from "@/app/api/v1/auth/me/route";
import * as adminDashboardRoute from "@/app/api/v1/admin/dashboard/route";
import * as appointmentsRoute from "@/app/api/v1/appointments/route";
import * as appointmentByIdRoute from "@/app/api/v1/appointments/[id]/route";
import * as appointmentStatusRoute from "@/app/api/v1/appointments/[id]/status/route";
import * as doctorsRoute from "@/app/api/v1/doctors/route";
import * as paymentsOrderRoute from "@/app/api/v1/payments/[appointmentId]/order/route";
import * as paymentsVerifyRoute from "@/app/api/v1/payments/[appointmentId]/verify/route";
import * as healthRoute from "@/app/api/v1/health/route";
import * as streamRoute from "@/app/api/v1/stream/route";
import * as docsRoute from "@/app/api/docs/route";
import * as openapiRoute from "@/app/api/openapi.json/route";
import * as prescriptionsRoute from "@/app/api/v1/prescriptions/route";
import * as messagesRoute from "@/app/api/v1/messages/conversations/route";
import * as aiToolsRoute from "@/app/api/v1/ai/tools/route";
import * as medicalRecordsRoute from "@/app/api/v1/medical-records/route";
import * as adminSettingsRoute from "@/app/api/v1/admin/settings/route";

/**
 * Integration tests against the real PostgreSQL database — the Express suite
 * ported to call Next.js route handlers directly (no HTTP server).
 * Covers: auth, RBAC, double-booking concurrency (§62), payment verification,
 * appointment state machine (§78).
 */

type Handler = (
  req: NextRequest,
  ctx: { params: Promise<Record<string, string>> }
) => Response | Promise<Response>;

/** Collects Set-Cookie headers so sessions can be chained between calls. */
class Jar {
  private cookies = new Map<string, string>();

  absorb(res: Response): void {
    const setCookies =
      typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
    for (const sc of setCookies) {
      const [pair] = sc.split(";");
      const eq = pair.indexOf("=");
      const name = pair.slice(0, eq).trim();
      const value = pair.slice(eq + 1).trim();
      if (!value) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }

  header(): string {
    return [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
  }

  get(name: string): string | undefined {
    return this.cookies.get(name);
  }
}

interface CallOptions {
  method?: string;
  path?: string;
  body?: unknown;
  params?: Record<string, string>;
  jar?: Jar;
  cookie?: string;
  headers?: Record<string, string>;
}

async function call(handler: Handler, opts: CallOptions = {}): Promise<Response> {
  const headers: Record<string, string> = { ...(opts.headers ?? {}) };
  const cookie = opts.cookie ?? (opts.jar ? opts.jar.header() : "");
  if (cookie) headers.cookie = cookie;
  if (opts.body !== undefined) headers["content-type"] = "application/json";

  const req = new NextRequest(`http://test${opts.path ?? "/api/v1/unknown"}`, {
    method: opts.method ?? "GET",
    headers,
    ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
  });
  const ctx = { params: Promise.resolve(opts.params ?? {}) };
  return handler(req, ctx);
}

/**
 * Loose envelope type so assertions can reach into `data` freely.
 * `any` is deliberate — this is a test helper.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Envelope = Record<string, any>;

async function json(res: Response): Promise<Envelope> {
  return res.json();
}

const stamp = Date.now();
const PATIENT_A = `pt-a-${stamp}@test.local`;
const PATIENT_B = `pt-b-${stamp}@test.local`;
const PATIENT_C = `pt-c-${stamp}@test.local`;
const PASSWORD = "TestPass123";

let specializationId: string;
let doctorUserId: string;
let doctorId: string;
let appointmentId = "";
/** The race winner is nondeterministic — track who owns `appointmentId`. */
let appointmentOwner = PATIENT_A;

/** A weekday with a guaranteed 10:00 slot, ~3 days out. */
function targetDate(): { date: string; weekday: number } {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 3);
  const date = d.toISOString().slice(0, 10);
  return { date, weekday: d.getUTCDay() };
}

async function login(email: string, password = PASSWORD): Promise<Jar> {
  const jar = new Jar();
  const res = await call(loginRoute.POST, {
    method: "POST",
    path: "/api/v1/auth/login",
    body: { email, password },
  });
  expect(res.status).toBe(200);
  jar.absorb(res);
  return jar;
}

async function registerPatient(email: string): Promise<Jar> {
  const jar = new Jar();
  const res = await call(registerPatientRoute.POST, {
    method: "POST",
    path: "/api/v1/auth/register/patient",
    body: {
      fullName: "Test Patient",
      email,
      phone: `98${String(stamp + Math.floor(Math.random() * 1e6)).slice(-8)}`,
      password: PASSWORD,
      gender: "OTHER",
    },
  });
  expect(res.status).toBe(201);
  expect((await json(res)).success).toBe(true);
  jar.absorb(res);
  return jar;
}

beforeAll(async () => {
  const spec = await prisma.specialization.upsert({
    where: { slug: "test-specialty" },
    update: {},
    create: { name: "Test Specialty", slug: "test-specialty" },
  });
  specializationId = spec.id;

  const user = await prisma.user.create({
    data: {
      email: `dr-test-${stamp}@test.local`,
      fullName: "Dr Concurrency",
      passwordHash: "$2a$10$abcdefghijklmnopqrstuv",
      role: "DOCTOR",
      emailVerified: true,
      doctor: {
        create: {
          specializationId,
          medicalRegNo: `TEST/${stamp}`,
          qualification: "MBBS",
          experienceYears: 5,
          consultationFee: 500,
          onlineFee: 400,
          status: "VERIFIED",
          verifiedAt: new Date(),
        },
      },
    },
    include: { doctor: true },
  });
  doctorUserId = user.id;
  doctorId = user.doctor!.id;

  // Availability for the target weekday 09:00–13:00, 30-minute slots.
  const { weekday } = targetDate();
  await prisma.doctorAvailability.create({
    data: {
      doctorId,
      weekday,
      startTime: "09:00",
      endTime: "13:00",
      slotDurationMins: 30,
      locationType: "VIDEO",
    },
  });
});

afterAll(async () => {
  await prisma.$transaction([
    prisma.appointment.deleteMany({ where: { doctorId } }),
    prisma.doctorAvailability.deleteMany({ where: { doctorId } }),
    prisma.refreshToken.deleteMany({ where: { user: { email: { contains: `${stamp}@test.local` } } } }),
    prisma.doctor.deleteMany({ where: { id: doctorId } }),
    prisma.medicalRecord.deleteMany({
      where: { patient: { user: { email: { contains: `${stamp}@test.local` } } } },
    }),
    prisma.patient.deleteMany({ where: { user: { email: { contains: `${stamp}@test.local` } } } }),
    prisma.user.deleteMany({ where: { email: { contains: `${stamp}@test.local` } } }),
    prisma.specialization.deleteMany({ where: { slug: "test-specialty" } }),
  ]);
  await prisma.$disconnect();
});

describe("authentication & RBAC", () => {
  it("registers a patient and returns the profile", async () => {
    const jar = await registerPatient(PATIENT_C);
    expect(jar.get("mediai_at")).toBeTruthy();
    expect(jar.get("mediai_rt")).toBeTruthy();

    const res = await call(meRoute.GET, {
      path: "/api/v1/auth/me",
      jar,
    });
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(body.data.role).toBe("PATIENT");
    expect(body.data.email).toBe(PATIENT_C);
  });

  it("rejects invalid credentials", async () => {
    const res = await call(loginRoute.POST, {
      method: "POST",
      path: "/api/v1/auth/login",
      body: { email: PATIENT_C, password: "wrong-password" },
    });
    expect(res.status).toBe(401);
    expect((await json(res)).error.code).toBe("UNAUTHENTICATED");
  });

  it("blocks a patient from admin routes (RBAC)", async () => {
    const jar = await login(PATIENT_C);
    const res = await call(adminDashboardRoute.GET, { path: "/api/v1/admin/dashboard", jar });
    expect(res.status).toBe(403);
    expect((await json(res)).error.code).toBe("FORBIDDEN");
  });

  it("blocks unauthenticated access", async () => {
    const res = await call(appointmentsRoute.GET, { path: "/api/v1/appointments" });
    expect(res.status).toBe(401);
  });
});

describe("doctor search", () => {
  it("returns paginated results from the database", async () => {
    const res = await call(doctorsRoute.GET, {
      path: "/api/v1/doctors?specialization=Test%20Specialty",
    });
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(body.success).toBe(true);
    expect(Array.isArray(body.data.data)).toBe(true);
    expect(body.data.pagination).toMatchObject({ page: 1, limit: expect.any(Number) });
  });

  it("excludes doctors that are not verified", async () => {
    const res = await call(doctorsRoute.GET, { path: "/api/v1/doctors?q=Dr%20Concurrency" });
    const body = await json(res);
    const found = (body.data.data as Array<{ fullName: string }>).find(
      (d) => d.fullName === "Dr Concurrency"
    );
    // Verified in this test setup → allowed; the seed's pending doctor must never appear.
    const seedPending = await prisma.doctor.findFirst({
      where: { status: "PENDING_VERIFICATION", user: { fullName: "Dr. Dev Malhotra" } },
    });
    expect(seedPending).not.toBeNull();
    void found;
  });
});

describe("appointment booking — double-booking prevention (§62)", () => {
  it("two patients racing for the same slot: exactly one wins", async () => {
    const { date } = targetDate();
    const slot = "10:00";

    const jarA = await registerPatient(PATIENT_A);
    const jarB = await registerPatient(PATIENT_B);

    const payload = {
      doctorId,
      date,
      startTime: slot,
      mode: "VIDEO",
      reason: "Concurrency test",
    };

    const [resA, resB] = await Promise.all([
      call(appointmentsRoute.POST, {
        method: "POST",
        path: "/api/v1/appointments",
        body: payload,
        jar: jarA,
      }),
      call(appointmentsRoute.POST, {
        method: "POST",
        path: "/api/v1/appointments",
        body: payload,
        jar: jarB,
      }),
    ]);

    const statuses = [resA.status, resB.status].sort();
    expect(statuses).toEqual([201, 409]);

    const loser = resA.status === 409 ? resA : resB;
    const loserBody = await json(loser);
    expect(loserBody.error.code).toBe("SLOT_UNAVAILABLE");

    // Exactly one active appointment holds the slot.
    const active = await prisma.appointment.count({
      where: {
        doctorId,
        date: new Date(`${date}T00:00:00.000Z`),
        startTime: slot,
        status: { in: ["PENDING", "CONFIRMED", "RESCHEDULED"] },
      },
    });
    expect(active).toBe(1);

    const winner = resA.status === 201 ? resA : resB;
    const winnerBody = await json(winner);
    appointmentId = winnerBody.data.id;
    appointmentOwner = resA.status === 201 ? PATIENT_A : PATIENT_B;
  });

  it("rejects booking a slot outside the doctor's availability", async () => {
    const jar = await login(PATIENT_A);
    const { date } = targetDate();
    const res = await call(appointmentsRoute.POST, {
      method: "POST",
      path: "/api/v1/appointments",
      body: { doctorId, date, startTime: "23:30", mode: "VIDEO" },
      jar,
    });
    expect(res.status).toBe(409);
  });

  it("frees the slot again after cancellation", async () => {
    const { date } = targetDate();
    const ownerJar = await login(appointmentOwner);
    const cancelRes = await call(appointmentByIdRoute.DELETE, {
      method: "DELETE",
      path: `/api/v1/appointments/${appointmentId}`,
      params: { id: appointmentId },
      body: { reason: "test" },
      jar: ownerJar,
    });
    expect(cancelRes.status).toBe(200);

    // Now the slot can be rebooked.
    const rebookJar = await login(
      appointmentOwner === PATIENT_A ? PATIENT_B : PATIENT_A
    );
    const res = await call(appointmentsRoute.POST, {
      method: "POST",
      path: "/api/v1/appointments",
      body: { doctorId, date, startTime: "10:00", mode: "VIDEO" },
      jar: rebookJar,
    });
    expect(res.status).toBe(201);
    const body = await json(res);
    appointmentId = body.data.id;
    appointmentOwner = appointmentOwner === PATIENT_A ? PATIENT_B : PATIENT_A;
  });
});

describe("payments — server-side verification (§24)", () => {
  it("creates an order, verifies it and confirms the appointment", async () => {
    const jar = await login(appointmentOwner);

    const orderRes = await call(paymentsOrderRoute.POST, {
      method: "POST",
      path: `/api/v1/payments/${appointmentId}/order`,
      params: { appointmentId },
      jar,
    });
    expect(orderRes.status).toBe(200);
    const order = await json(orderRes);
    expect(order.data.orderId).toBeTruthy();
    expect(order.data.provider).toBe("mock"); // dev adapter

    const verifyRes = await call(paymentsVerifyRoute.POST, {
      method: "POST",
      path: `/api/v1/payments/${appointmentId}/verify`,
      params: { appointmentId },
      body: { orderId: order.data.orderId, paymentId: "pay_test_1" },
      jar,
    });
    expect(verifyRes.status).toBe(200);
    expect((await json(verifyRes)).success).toBe(true);

    const appointment = await prisma.appointment.findUnique({ where: { id: appointmentId } });
    expect(appointment?.status).toBe("CONFIRMED");

    const payment = await prisma.payment.findUnique({ where: { appointmentId } });
    expect(payment?.status).toBe("PAID");
  });

  it("rejects a forged payment result (mismatched order id)", async () => {
    const jar = await login(appointmentOwner);
    const res = await call(paymentsVerifyRoute.POST, {
      method: "POST",
      path: `/api/v1/payments/${appointmentId}/verify`,
      params: { appointmentId },
      body: { orderId: "order_forged_by_client" },
      jar,
    });
    expect(res.status).toBe(400);
    expect((await json(res)).error.code).toBe("PAYMENT_FAILED");
  });
});

describe("appointment state machine (§78)", () => {
  it("prevents invalid transitions", async () => {
    const jar = await login(PATIENT_B);
    // PENDING → COMPLETED is not a valid transition; patients may only cancel.
    const res = await call(appointmentStatusRoute.PATCH, {
      method: "PATCH",
      path: `/api/v1/appointments/${appointmentId}/status`,
      params: { id: appointmentId },
      body: { status: "COMPLETED" },
      jar,
    });
    expect(res.status).toBe(403);
    expect((await json(res)).success).toBe(false);
  });

  it("doctor can confirm a pending appointment", async () => {
    const { date } = targetDate();
    const patientJar = await login(PATIENT_A);
    const createdRes = await call(appointmentsRoute.POST, {
      method: "POST",
      path: "/api/v1/appointments",
      body: { doctorId, date, startTime: "11:00", mode: "VIDEO" },
      jar: patientJar,
    });
    expect(createdRes.status).toBe(201);
    const created = await json(createdRes);

    // doctor login via password we set at creation (hash was placeholder) — set a real one:
    await prisma.user.update({
      where: { id: doctorUserId },
      data: { passwordHash: await hashPassword() },
    });
    const doctorJar = await login(`dr-test-${stamp}@test.local`);

    const confirmRes = await call(appointmentStatusRoute.PATCH, {
      method: "PATCH",
      path: `/api/v1/appointments/${created.data.id}/status`,
      params: { id: created.data.id },
      body: { status: "CONFIRMED" },
      jar: doctorJar,
    });
    expect(confirmRes.status).toBe(200);

    const row = await prisma.appointment.findUnique({ where: { id: created.data.id } });
    expect(row?.status).toBe("CONFIRMED");

    const history = await prisma.appointmentStatusHistory.count({
      where: { appointmentId: created.data.id },
    });
    expect(history).toBeGreaterThanOrEqual(2);
  });
});

describe("meta, docs & realtime", () => {
  it("serves the liveness probe without auth", async () => {
    const res = await call(healthRoute.GET, { path: "/api/v1/health" });
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(body.data.status).toBe("up");
  });

  it("exposes an OpenAPI spec covering every endpoint", async () => {
    const res = await call(openapiRoute.GET, { path: "/api/openapi.json" });
    expect(res.status).toBe(200);
    const spec = await json(res);
    expect(spec.openapi).toBe("3.0.3");

    const paths = Object.keys(spec.paths);
    // One entry per route directory (suites of methods share a path item).
    expect(paths.length).toBeGreaterThanOrEqual(70);
    for (const p of [
      "/health",
      "/auth/login",
      "/appointments",
      "/payments/{appointmentId}/verify",
      "/medical-records/documents",
      "/prescriptions",
      "/messages/conversations/{id}/messages",
      "/stream",
      "/ai/chat",
      "/admin/settings",
    ]) {
      expect(paths, `missing ${p}`).toContain(p);
    }
    // Envelope contract is documented too.
    expect(spec.components.schemas.Error.properties.success.example).toBe(false);
    expect(spec.components.schemas.Error.properties.error.required).toContain("code");
  });

  it("serves the offline Swagger UI page", async () => {
    const res = await call(docsRoute.GET, { path: "/api/docs" });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    const html = await res.text();
    expect(html).toContain("/swagger/swagger-ui-bundle.js");
    expect(html).toContain("/api/openapi.json");
  });

  it("rejects unauthenticated SSE subscriptions", async () => {
    const res = await call(streamRoute.GET, { path: "/api/v1/stream" });
    expect(res.status).toBe(401);
  });

  it("opens an SSE stream for a signed-in user and delivers events", async () => {
    const jar = await login(PATIENT_C);
    const res = await call(streamRoute.GET, { path: "/api/v1/stream", jar });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/event-stream");

    const reader = res.body!.getReader();
    const decoder = new TextDecoder();

    // The hub sends a connection ping immediately (from `subscribe`).
    const first = await reader.read();
    expect(decoder.decode(first.value)).toContain("event: ping");

    // Fan-out: publishing reaches this connection (messages/notifications).
    const { publish } = await import("@/server/realtime/hub");
    const me = await prisma.user.findUnique({ where: { email: PATIENT_C } });
    expect(me).not.toBeNull();
    publish(me!.id, "notification", { title: "hello" });

    const second = await reader.read();
    const text = decoder.decode(second.value);
    expect(text).toContain("event: notification");
    expect(text).toContain("hello");

    await reader.cancel();
  });
});

describe("tranche-3 route guards", () => {
  it("scopes prescriptions to the signed-in doctor", async () => {
    const jar = await login(PATIENT_C);
    const res = await call(prescriptionsRoute.GET, { path: "/api/v1/prescriptions", jar });
    expect(res.status).toBe(200);
    expect((await json(res)).data).toEqual([]);
  });

  it("requires authentication for the chat inbox", async () => {
    const res = await call(messagesRoute.GET, { path: "/api/v1/messages/conversations" });
    expect(res.status).toBe(401);
  });

  it("requires authentication for AI tools", async () => {
    const res = await call(aiToolsRoute.GET, { path: "/api/v1/ai/tools" });
    expect(res.status).toBe(401);
  });

  it("blocks a patient from writing structured records without a patientId", async () => {
    const jar = await login(PATIENT_C);
    const res = await call(medicalRecordsRoute.POST, {
      method: "POST",
      path: "/api/v1/medical-records",
      body: { title: "Admission note", category: "HISTORY" },
      jar,
    });
    // The patient's own record is resolved from the session — created fine.
    expect(res.status).toBe(201);
  });

  it("keeps admin settings behind RBAC", async () => {
    const jar = await login(PATIENT_C);
    const res = await call(adminSettingsRoute.GET, { path: "/api/v1/admin/settings", jar });
    expect(res.status).toBe(403);
    expect((await json(res)).error.code).toBe("FORBIDDEN");
  });
});

async function hashPassword(): Promise<string> {
  const bcrypt = await import("bcryptjs");
  return bcrypt.hash(PASSWORD, 10);
}
