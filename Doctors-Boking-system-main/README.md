# MediAI

**AI-Powered Doctor Booking & Healthcare Management System** — Find the right doctor. Book smarter. Get better care.

One **Next.js 16 (Turbopack)** application: the patient product, the doctor portal, the admin console and the REST API all live in the same codebase, separated by routing.

```
MediAI/
├── src/
│   ├── app/                     Next.js App Router
│   │   ├── (patient)/           patient UI          → /, /doctors, /login, /dashboard…
│   │   ├── doctor/              doctor portal       → /doctor/*
│   │   ├── admin/               admin console       → /admin/*
│   │   ├── layout.tsx           root: next/font typography, providers, skip-link
│   │   └── api/v1/**/route.ts   backend (REST)      → /api/v1/*
│   ├── server/                  config · lib · middleware · services · realtime (SSE) · jobs
│   ├── components/              shared UI kit ("Sanjeevani Pulse")
│   └── lib/                     client helpers (axios, theme, query keys, formatting)
├── prisma/                      schema.prisma (~28 entities), migrations, seed
├── packages/                    shared-types · validation (zod, shared by UI + API)
├── tests/                       vitest integration suite (incl. booking race test)
├── docs/                        API.md · ARCHITECTURE.md · DEPLOYMENT.md
├── docker/                      app.Dockerfile · docker-compose.yml
└── .github/workflows/ci.yml     CI: typecheck → lint → tests → build → docker
```

## Quick start (no Docker required)

```powershell
# 1. Environment — copy and adjust; defaults work for local dev
copy .env.example .env

# 2. Database — any PostgreSQL 14+. On Windows, `npm run dev` starts the bundled
#    portable PostgreSQL instance automatically. For manual control:
powershell -ExecutionPolicy Bypass -File tools\db.ps1 start

# 3. Install, migrate, seed demo data
npm install
npm run db:migrate
npm run db:seed

# 4. Run everything (Turbopack dev server)
npm run dev                        # → http://localhost:3000
#    On Windows this also starts PostgreSQL and loads the Gemini key from
#    the User environment when AI_PROVIDER=gemini.
```

| Surface | URL |
|---|---|
| Patient app | http://localhost:3000/ |
| Doctor portal | http://localhost:3000/doctor |
| Admin console | http://localhost:3000/admin |
| REST API + Swagger | http://localhost:3000/api/v1 · http://localhost:3000/api/docs |

## Tests

```powershell
npm test          # vitest — RBAC, search, payments, state machine, and the
                  # double-booking race: Patient A → 201, Patient B → 409 SLOT_UNAVAILABLE
```

## Environment variables

See [`.env.example`](.env.example). Highlights:

| Variable | Purpose | Default |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection | local `mediai` db |
| `JWT_SECRET` / `JWT_REFRESH_SECRET` | access / refresh signing | dev values |
| `AI_PROVIDER` | `openai` \| `openrouter` \| `gemini` \| `ollama` \| `mock` | `mock` |
| `AI_API_KEY`, `GEMINI_API_KEY`, `AI_BASE_URL`, `AI_MODEL` | provider credentials | empty → honest mock |
| `PAYMENT_PROVIDER` | `razorpay` \| `mock` (dev only) | `mock` |
| `EMAIL_PROVIDER` | `smtp` \| `console` (dev only) | `console` |
| `VIDEO_PROVIDER` | `jitsi` (default) \| twilio \| agora \| daily | `jitsi` |
| `MAP_PROVIDER` | `osm` (keyless Leaflet) \| `google` | `osm` |
| `REDIS_URL` | optional; in-memory fallbacks when empty | empty |
| `MAINTENANCE_MODE` | admin-configurable at runtime | `false` |

### Gemini setup

For Gemini chat, set `AI_PROVIDER=gemini` and choose a model in `.env`. The
Windows dev launcher reads `GEMINI_API_KEY` from the User environment without
writing the key to the repository:

```powershell
setx GEMINI_API_KEY "your-key-here"
```

Open a new PowerShell window before running `npm run dev`. Never commit API keys
to `.env`, source files or Git.

Patient accounts are ready to use immediately after registration; email
verification is not part of the patient flow.

## Development test accounts (seeded — development only)

```
patient@example.com / Patient@123
doctor@example.com  / Doctor@123
admin@example.com   / Admin@123
```

## Docker

```bash
cd docker
JWT_SECRET=change-me JWT_REFRESH_SECRET=change-me-too docker compose up --build
# one container serves UI + API on http://localhost:3000
```

## API

- Swagger UI: <http://localhost:3000/api/docs> · OpenAPI: `/api/openapi.json`
- Contract reference: [`docs/API.md`](docs/API.md)
- Realtime: SSE at `GET /api/v1/stream` (notifications, chat messages, typing) with polling fallback

## Security & compliance notes

- HTTP-only cookies for tokens (`localStorage` never used); rotating refresh tokens stored as hashes; same-origin by design (no CORS surface).
- RBAC (`PATIENT` / `DOCTOR` / `ADMIN`) enforced in handler middleware; ownership checks on every resource.
- Zod validation on every request boundary; structured error envelope with machine-readable codes.
- Double-booking prevented by transaction + `slotKey` unique constraint — the database is the final arbiter (verified by a concurrency test).
- Payments verified server-side (HMAC signature) — client results are never trusted.
- Medical files: MIME/extension validation, 10 MB limit, randomized names, private directory, authorization + audit on every download.
- AI layer uses a provider abstraction with an explicit tool registry; it **never invents doctors, availability, fees or medical values**, and surfaces emergency language with a 112 call-to-action.
- Rate limits per sensitive operation (login, registration, password reset, booking, payment, AI, search) with Redis swap-in.
- Audit log for sensitive actions; redacted structured logs (no passwords/tokens/signatures).

## Known limitations

- Redis-backed distributed rate limiting / settings cache / reminder queue fall back to in-process adapters when `REDIS_URL` is empty (reminder scheduler runs once per instance via `src/instrumentation.ts`).
- OCR/PDF text extraction for AI document summaries is not wired: summaries honestly report "text not extracted" instead of inventing values.
- Email runs through a `console` adapter in development; SMTP is configured but untested without real credentials. Patient email verification is disabled.
- Razorpay integration implements order creation, signature verification and refunds but is only exercised with the mock provider here (no live keys).
- SSE replaces Socket.IO (single app, no custom server); clients auto-reconnect and fall back to polling.
- The portable PostgreSQL helper is Windows-only; other platforms should point `DATABASE_URL` at their own PostgreSQL.
