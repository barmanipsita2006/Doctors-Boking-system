# MediAI API Contract

Base URL: `http://localhost:3000/api/v1` — Swagger UI: `http://localhost:3000/api/docs`

## Conventions

- **Envelope**: success → `{ success: true, message, data }`; error → `{ success: false, message, error: { code, details? } }`
- **Pagination**: list endpoints return `{ data: T[], pagination: { page, limit, total, totalPages } }`
- **Auth**: HTTP-only cookies `mediai_at` (access, 15 min) + `mediai_rt` (refresh, 30d, path `/api/v1/auth`). `Authorization: Bearer <accessToken>` also accepted. Frontends must call `POST /auth/refresh` on 401 before failing.
- **Error codes**: `VALIDATION_ERROR | UNAUTHENTICATED | FORBIDDEN | NOT_FOUND | CONFLICT | SLOT_UNAVAILABLE | RATE_LIMITED | PAYMENT_FAILED | INVALID_TRANSITION | MAINTENANCE | AI_PROVIDER_ERROR | INTERNAL`
- **CSRF**: same-site cookies; send `credentials: 'include'` from the SPA.
- **Timezone**: all appointment `date` (`YYYY-MM-DD`) and `startTime`/`endTime` (`HH:MM`) values are Asia/Kolkata wall-clock.

## Public / meta

| Method | Path | Notes |
|---|---|---|
| GET | `/health` | liveness |
| GET | `/settings/public` | `{ emergencyNumber, platformName, demoMode, currency, timezone, mapProvider, videoProvider, paymentProvider, aiProvider }` |
| GET | `/specializations` | catalog with `doctorCount` |
| GET | `/docs` | Swagger UI |

## Auth (`/auth`)

| Method | Path | Body / notes |
|---|---|---|
| POST | `/auth/register/patient` | `{ fullName, email, phone, password, dateOfBirth?, gender?, address?, city?, state? }` → 201, sets cookies |
| POST | `/auth/register/doctor` | + `specializationId, medicalRegNo, qualification, experienceYears, consultationFee, onlineFee` |
| POST | `/auth/login` | `{ email, password }` → `{ user, accessToken }` |
| POST | `/auth/refresh` | rotates refresh cookie |
| POST | `/auth/logout` | revokes session |
| GET | `/auth/me` | current user (role, patient/doctor profile) |
| POST | `/auth/verify-email/request` | `{ email }` |
| POST | `/auth/verify-email` | `{ email, code }` (6 digits) |
| POST | `/auth/forgot-password` | `{ email }` |
| POST | `/auth/reset-password` | `{ email, code, password }` |

## Doctors (public)

| Method | Path | Notes |
|---|---|---|
| GET | `/doctors` | query: `q, specialization, location, minFee, maxFee, minRating, experience, gender, language, consultationType, date, sort(relevance\|rating\|experience\|fee_asc\|fee_desc\|availability), page, limit` → `{ data: DoctorCardDto[], pagination }` |
| GET | `/doctors/:id` | full profile: clinics, qualifications, reviews, `ratingBreakdown`, `nextAvailable` |
| GET | `/doctors/:id/availability?date=YYYY-MM-DD&mode=` | `{ date, slots: [{ start, end, available, mode }] }` — past slots today excluded |
| GET | `/doctors/:id/availability/range?from=&days=` | calendar view |
| GET/PATCH | `/doctors/me/profile` | DOCTOR only |

## Appointments (auth)

| Method | Path | Notes |
|---|---|---|
| POST | `/appointments` | PATIENT: `{ doctorId, date, startTime, mode, clinicId?, reason? }` → 201; **409 `SLOT_UNAVAILABLE` if taken** |
| GET | `/appointments` | role-scoped; query `status, from, to, page, limit` |
| GET | `/appointments/stats` | DOCTOR dashboard: `{ todayAppointments, pendingRequests, totalPatients, todayEarnings, monthlyEarnings }` |
| GET | `/appointments/:id` | includes `statusHistory`, `payment`, `prescription` |
| PATCH | `/appointments/:id/status` | `{ status, note? }` — PATIENT may only set `CANCELLED`; DOCTOR: `CONFIRMED/REJECTED/COMPLETED/NO_SHOW`; ADMIN: all. Invalid → 409 `INVALID_TRANSITION` |
| POST | `/appointments/:id/reschedule` | PATIENT: `{ date, startTime, reason? }` (doctor's original slot stays held) |
| POST | `/appointments/:id/reschedule/respond` | DOCTOR: `{ approve: boolean }` |
| DELETE | `/appointments/:id` | cancel (PATIENT), body `{ reason? }` |

## Availability (DOCTOR only)

`GET/PUT /availability` — PUT body `{ windows: [{ weekday 0-6, startTime, endTime, slotDurationMins(15|20|30|45|60), clinicId?, locationType }] }` replaces the week.
`GET/POST /availability/blocked` (`{ date, startTime?, endTime?, reason? }`), `DELETE /availability/blocked/:id`.

## Payments (PATIENT)

`POST /payments/:appointmentId/order` → `{ orderId, amount, provider, keyId, paymentId }`
`POST /payments/:appointmentId/verify` → `{ orderId, paymentId?, signature? }` (server verifies; mock provider accepts `order_mock_*`). On success appointment becomes `CONFIRMED`.
`POST /payments/:appointmentId/refund` → refund lifecycle `REQUESTED → PROCESSING → REFUNDED` (admin processes).

With `PAYMENT_PROVIDER=razorpay`, frontends load `https://checkout.razorpay.com/v1/checkout.js`, pay with `keyId` + `orderId`, then send `{ orderId, paymentId, signature }`.

## Records & prescriptions

- `POST /medical-records/documents` multipart `file` (+ `patientId?` for doctors, `category`), max 10 MB, `application/pdf|image/jpeg|image/png|image/webp`
- `GET /medical-records/documents`, `GET .../:id/download`, `POST .../:id/summarize` (AI, honest "not extracted" fallback), `DELETE .../:id`
- `GET/POST /medical-records` structured records (`category: HISTORY|LAB_REPORT|DOCTOR_NOTE|SUMMARY`)
- `POST /prescriptions` DOCTOR: `{ appointmentId, diagnosis?, notes?, followUp?, followUpDate?, medicines: [{ medicine, dosage, frequency, duration, instructions? }] }` → completes appointment
- `GET /prescriptions`, `GET /prescriptions/:id` (printable)

## Reviews

`POST /reviews` `{ appointmentId, rating 1-5, comment? }` — only `COMPLETED`, once per appointment; recomputes doctor aggregate. `GET /reviews/doctor/:id` public.

## Notifications & chat

- `GET /notifications?unread=true`, `PATCH /notifications/read-all`, `PATCH /notifications/:id/read`, `DELETE /notifications/:id`
- `GET/POST /messages/conversations`, `GET/POST /messages/conversations/:id/messages`
- **Socket.IO replaced by SSE** (single Next.js app, no custom server): `GET /api/v1/stream`
  (auth via cookie) returns `text/event-stream`. Events:
  - `event: notification` / `data: { NotificationDto }`
  - `event: message` / `data: { MessageDto & { conversationId } }`
  - `event: typing` / `data: { conversationId, isTyping, userId }`
  - `event: ping` heartbeat every ~25 s (use to reset UI connection state).
  Use the browser `EventSource` (auto-reconnects); fall back to 30 s polling of
  `GET /notifications?unread=true` when the stream is unavailable.

## Single-app structure (Next.js, Turbopack)

One codebase — routing differentiates the surfaces:

```
src/
├── app/
│   ├── layout.tsx              root: fonts, providers, skip-link
│   ├── (patient)/…             patient UI     → /, /doctors, /login, /dashboard…
│   ├── doctor/…                doctor portal  → /doctor/*
│   ├── admin/…                 admin portal   → /admin/*
│   └── api/v1/**/route.ts      backend route handlers (same envelope as before)
├── server/                     config, lib, services, middleware, realtime, jobs
├── components/                 shared UI kit (Sanjeevani Pulse)
└── lib/                        client helpers (axios client, theme, format, query keys)
```

All surfaces call the API same-origin (`/api/v1`, cookies, no CORS).

## Patients

`GET/PATCH /patients/me`, `GET/POST/DELETE /patients/me/emergency-contacts`, `GET /patients/dashboard` → `{ upcoming, recent, counts, reviewable }`.

## AI (`/ai`, rate-limited 20/15 min)

- `POST /ai/chat` `{ message, conversationId? }` → `{ conversationId, reply, emergency, sources?: { doctors } }` — `emergency: true` must surface the 112 banner
- `GET /ai/conversations`, `GET/DELETE /ai/conversations/:id`
- `POST /ai/recommend` `{ specialty?, symptoms?, location?, mode?, maxFee?, language?, limit? }` → `{ recommendedDoctors, reasoning, specialty, confidence, note }`
- `POST /ai/appointment-search` `{ message }` → `{ params: AiSearchParams, results }`
- `GET /ai/appointments/:id/summary` → `{ summary, facts }`
- `GET /ai/tools` → tool metadata (`requiresConfirmation`)

## Admin (ADMIN only)

`GET /admin/dashboard`, `GET /admin/analytics`, `GET /admin/doctors?status=&q=`, `PATCH /admin/doctors/:id/status` `{ status: VERIFIED|REJECTED|SUSPENDED }`, `GET /admin/patients`, `PATCH /admin/users/:id/status`, `GET /admin/appointments`, `GET /admin/payments`, `GET /admin/refunds`, `POST /admin/refunds/:id/process`, `GET /admin/reviews`, `PATCH /admin/reviews/:id/status`, `POST/GET /admin/specializations`, `DELETE /admin/specializations/:id`, `GET/POST /admin/clinics`, `GET /admin/ai/usage`, `GET /admin/audit-logs`, `GET/PUT /admin/settings` (incl. `maintenance_mode`).

## Dev test accounts (seeded, development only)

```
patient@example.com / Patient@123
doctor@example.com  / Doctor@123
admin@example.com   / Admin@123
```
