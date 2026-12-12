# MediAI — Deployment Guide

## 1. Build artifacts

```bash
npm ci
npx prisma generate
npm run build          # shared-types → validation → Next.js production build
```

Outputs:

| Artifact | Path |
|---|---|
| Whole product (UI + API) | `.next/` — served by `next start` |
| Static assets | `public/` |

## 2. Database

```bash
npx prisma migrate deploy     # applies committed migrations (never `migrate dev` in prod)
npx tsx prisma/seed.ts        # OPTIONAL — demo data only; skip on real deployments
```

Use a managed PostgreSQL 14+ (RDS, Cloud SQL, Neon, Aiven…). Set `DATABASE_URL` with
`?schema=public` and **pool sizing appropriate to your instance** (PgBouncer recommended above
a few API replicas).

## 3. Required environment

Copy `.env.example` and set at minimum:

- `NODE_ENV=production`
- `DATABASE_URL`
- **`JWT_SECRET` / `JWT_REFRESH_SECRET`** — 32+ random bytes each
  (`node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`)
- `CLIENT_URL` / `DOCTOR_PORTAL_URL` / `ADMIN_PORTAL_URL` — exact origins (CORS allowlist)
- Provider credentials: `AI_PROVIDER` + `AI_API_KEY` (or `AI_BASE_URL`/`AI_MODEL` for
  OpenRouter/Ollama), `PAYMENT_PROVIDER=razorpay` + `RAZORPAY_KEY_ID/SECRET`,
  `EMAIL_PROVIDER=smtp` + SMTP settings
- `REDIS_URL` — strongly recommended in production (rate limits, settings cache, reminders become
  multi-instance safe)

> The dev-only `mock` payment provider and `console` email adapter refuse to be mistaken for a
> production setup: keep `PAYMENT_PROVIDER=razorpay` and `EMAIL_PROVIDER=smtp` in prod.

## 4. Run

**Docker (provided):**

```bash
cd docker
JWT_SECRET=... JWT_REFRESH_SECRET=... docker compose up --build -d
docker compose exec app npx prisma migrate deploy
```

**Bare metal / VM:**

```bash
npm ci && npx prisma generate && npm run build
npx prisma migrate deploy
npx next start -p 3000        # put behind a process manager (pm2, systemd) + TLS
```

**Windows service for the dev DB (this environment):** `tools\db.ps1 start|stop|status`
(scheduled task `MediaiPostgres` runs `tools/start-pg.cmd`).

## 5. Reverse proxy

The single Next.js process serves UI and API on one port — terminate TLS at nginx/ALB and
proxy everything to `:3000`. WebSocket upgrade headers are **not** required (realtime is SSE);
if you front it with a proxy that buffers responses, disable buffering for `/api/v1/stream`
(`proxy_buffering off` in nginx).

Cookies are `HttpOnly; SameSite=Lax` and everything is same-origin — no CORS configuration.

## 6. Post-deploy checks

1. `GET /api/v1/health` → `{"status":"up"}`
2. `GET /api/docs` renders Swagger
3. Login with a real account; refresh the page (cookie session survives)
4. Book → pay (Razorpay test mode) → confirm the appointment flips to `CONFIRMED`
5. Trigger a password-reset e-mail and confirm it leaves via SMTP
6. `GET /api/v1/settings/public` shows your configured `emergencyNumber`

## 7. Scaling & ops

- **API** is stateless (JWT + DB) → horizontal scale behind a load balancer; set `REDIS_URL` so
  rate limits/settings/reminders are shared, otherwise each replica keeps its own memory copies.
- **SSE** — `GET /api/v1/stream` fans out in-process; for multiple replicas move the realtime
  hub to Redis pub/sub and enable sticky sessions at the LB for streaming connections.
- **Jobs** (reminders) — the in-process scheduler should be enabled on exactly one instance, or
  moved to BullMQ on Redis.
- **Backups** — `pg_dump` on a schedule; medical file storage (`storage/` or S3) must be included.
- **Secrets** — inject via environment/secret manager; `.env` is git-ignored and must never be
  committed.
- **Observability** — structured pino logs with request ids → ship to your aggregator; AI calls,
  payments and state transitions are already recorded in `AiObservation` / `AuditLog` tables.

## 8. CI/CD

`.github/workflows/ci.yml` runs on push/PR: API lint + typecheck + tests (PostgreSQL service
container, seeded, includes the double-booking race test) → full monorepo build → Docker image
builds on `main`. Extend the `docker` job with `push: true` + registry credentials for releases.
