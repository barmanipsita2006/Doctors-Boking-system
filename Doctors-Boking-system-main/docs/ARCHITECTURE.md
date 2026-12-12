# MediAI — Architecture Notes

## System overview

One **Next.js 16** application (Turbopack dev, App Router) serves everything:

```
                       ┌────────────────────────────────────────────┐
                       │            Next.js (one process)          │
  browser ───────────► │  App Router pages                          │
   /                │    (patient)  /doctor/*   /admin/*          │
   /api/v1/*  ────────► │  Route handlers  src/app/api/v1/**         │
                       │    auth · doctors · appointments · ai · …  │
                       │  Service layer  src/server/**              │
                       └───────┬───────────────────────┬────────────┘
                               │ Prisma                │ providers (interfaces)
                               ▼                       ├─ AIProvider      openai | openrouter | ollama | mock
                        PostgreSQL (mediai)            ├─ PaymentProvider razorpay | mock (dev)
                        + optional Redis               ├─ EmailProvider   smtp | console (dev)
                        (in-memory fallbacks)          └─ VideoProvider   jitsi (default) | twilio | agora | daily
```

- **Same-origin everywhere** — no CORS, cookies are first-party, the axios client just calls `/api/v1`.
- Realtime is **SSE** (`GET /api/v1/stream`) — no custom server, so `next dev` runs untouched Turbopack; clients fall back to polling.
- The three surfaces differ only by route group; they share the design system, UI kit, query client, theme and auth session.

## Request pipeline (route handlers)

Every handler follows the same shape:

```
NextRequest (cookies, body)
  → rateLimit (in-memory bucket keyed by user ?? ip; Redis-swappable)
  → maintenance guard (503 MAINTENANCE except ADMIN)
  → authenticate (JWT cookie mediai_at or Bearer) → requireRole
  → validate(zodSchema)
  → service call (src/server/services)
  → ok(data) | handleError(err) → { success, message, data | error:{code} }
```

Handlers never use `next/headers cookies()` — they read `request.cookies` and write via
`NextResponse.cookies` so they are **directly callable from tests** (the integration suite
constructs `NextRequest`s and invokes handler exports).

## Booking: three layers of double-booking protection (§62)

1. **Availability view** — `availability.service.getSlotsForDate` computes open slots from
   `DoctorAvailability` windows minus `BlockedDate` ranges minus taken appointments, and (for
   today) minus slots whose end time has passed (Asia/Kolkata wall clock).
2. **Pre-check inside a transaction** — `appointment.service.bookAppointment` opens
   `Prisma.$transaction`, recomputes availability *inside* it and rejects with 409
   `SLOT_UNAVAILABLE` if the requested `HH:MM` is not free or outside the doctor's windows.
3. **Database arbiter** — the insert sets `slotKey = "<doctorId>|<YYYY-MM-DD>|<HH:MM>"` backed by
   a **unique constraint**. Under a true race exactly one transaction commits; the loser gets
   P2002 → mapped to 409 `SLOT_UNAVAILABLE`.

The integration test fires two bookings concurrently and asserts `201 + 409` (never `500`, never
two rows).

### Appointment state machine (§78)

```
PENDING ──doctor──▶ CONFIRMED ──doctor──▶ COMPLETED ──patient──▶ reviewed
   │                   ├──▶ NO_SHOW ──▶ (terminal)
   ├──▶ CANCELLED (patient, frees slotKey)
   └──▶ REJECTED  (doctor)
CONFIRMED ──▶ RESCHEDULE_PENDING — patient requests; doctor approves/rejects
   approve ⇒ atomic swap of slotKey (original slot stays held meanwhile)
   reject  ⇒ stays CONFIRMED
Terminal: COMPLETED / REJECTED / CANCELLED
```

Transitions validated by `canTransition()` (shared in `packages/shared-types`) and appended to
`AppointmentStatusHistory` (actor + note + timestamp). Refunds run
`REQUESTED → PROCESSING → REFUNDED` / `FAILED`.

## Payment trust model (§24)

The client only reports *what happened on the gateway*; the server re-derives truth: Razorpay →
HMAC-SHA256(`order_id|payment_id`, secret) compared with `crypto.timingSafeEqual`; Mock (dev) →
signed `order_mock_*` tokens. The amount always comes from the server-side order.

## AI layer (never invents facts)

```
ai.service ──▶ AIProvider (JSON mode where supported, budget-capped retries)
   └──▶ tool registry (tools.ts): search_doctors, get_availability, get_appointment,
        get_medical_record_summary, book_appointment (confirm-gated), …
```

- Every tool reads **only the live DB** — the model picks tools and phrases results but cannot
  author doctors, slots, fees, lab values or medications; missing text → "text not extracted".
- Chat booking returns `requiresConfirmation: true` and executes only after user confirmation.
- Emergency language detection sets `emergency: true` → the UI renders a persistent 112 CTA.
- Observability: provider/model/latency/tokens/tool-calls recorded per call; failures retry with
  exponential backoff + jitter, then surface `AI_PROVIDER_ERROR` — never a fabricated answer.

## Auth (§39–§45)

- Access JWT (15 min) in HTTP-only cookie `mediai_at`; refresh (30 d) in `mediai_rt` scoped to
  `/api/v1/auth`, stored **hashed** server-side, **rotated** on every refresh, replay-detectable.
- Bearer tokens accepted for scripts; same verification path.
- bcrypt (cost from config), OTP flows for email verification / password reset (dev: code printed
  by the console e-mail adapter), per-operation rate limits, login audit entries.

## Realtime (SSE)

`src/server/realtime/hub.ts` keeps an in-memory registry of per-user subscribers.
`GET /api/v1/stream` subscribes the caller and forwards `notification` / `message` / `typing`
events with a 25 s `ping` heartbeat. Services call `publish(userId, event, payload)` where the
old code emitted socket events. Multi-instance deployments swap the hub for Redis pub/sub; UIs
auto-fall-back to 30 s polling.

## Data model highlights (prisma/schema.prisma)

~28 entities: `User` (role) → `Patient` | `Doctor` (→ `DoctorAvailability`, `BlockedDate`,
`Qualification`, `ClinicAssignment`); `Appointment` (+`slotKey`, reschedule fields, status
history); `Payment`/`Refund`; `MedicalRecord`/`Document`; `Prescription`(+`Medicine`); `Review`;
`Conversation`/`Message`; `Notification`; `AiConversation`/`AiMessage`/`AiObservation`;
`AuditLog`; `SystemSetting`; `OtpCode`; `RefreshToken`. Migrations are committed; `prisma/seed.ts`
creates the honest demo dataset and the three dev logins.

## Frontend conventions

- **Sanjeevani Pulse** design system: parchment light theme (default) + dark/system toggle,
  forest-green primary, coral accent, `next/font` typography (Bricolage Grotesque / Public Sans /
  Spline Sans Mono — no Inter/Roboto/Arial), no SaaS gradients.
- Server state via TanStack Query; same-origin axios client with single-flight 401→refresh.
- Patient surface: GSAP/ScrollTrigger + Lenis motion (reduced-motion guarded), signature
  kinetic slot-picker interaction. Portals: dense console styling, SVG charts, keyboard-first.
- Every view: loading skeleton → data | error+retry | empty state; error codes typed from
  `packages/shared-types`.
- Route groups keep the surfaces independent: `(patient)`, `doctor`, `admin` each own their layout,
  guard and stylesheet.

## Scaling notes

Swap points already abstracted: Redis (rate limits, settings cache, reminder queue) via
`REDIS_URL`; the reminder scheduler starts once via `src/instrumentation.ts`; API is stateless
(JWT + Postgres) so it scales horizontally behind a load balancer (sticky sessions only needed
for SSE fan-out, which moves to Redis pub/sub when you add replicas). See README →
"Known limitations" for what is intentionally in-memory in this environment.
