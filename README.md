# Ebra Backend Challenge — AI Call Orchestrator Service

Backend implementation for the Ebra AI calling platform challenge. The service accepts call requests, orchestrates outbound calls through a worker, integrates with PostgreSQL and Redis, and updates call status based on provider webhooks.

---

## Overview

Clients enqueue call jobs via the REST API. A background worker enforces concurrency rules, invokes the external AI call provider, retries failures with exponential backoff, and records lifecycle transitions. The system exposes metrics, documentation, and a development-friendly simulation of provider callbacks so the full flow operates without the vendor endpoint.

---

## Technologies

- Node.js 20 (ESM) and TypeScript 5
- Express 4
- Prisma ORM with PostgreSQL 15
- Redis 7 (global semaphore + per-phone locks)
- Axios HTTP client
- Docker & Docker Compose
- Swagger UI and OpenAPI 3.1 spec
- Jest & Supertest (optional)

---

## Prerequisites

- Node.js v20+
- npm v10+
- Docker Desktop (for container workflow)
- Prisma CLI available through `npx prisma`

---

## Environment Variables

Copy `.env.example` to `.env`. Key variables:

| Variable | Description | Default |
|----------|-------------|---------|
| `NODE_ENV` | Runtime environment | `development` |
| `PORT` | API server port | `3000` |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://postgres:postgres@db:5432/ebra?schema=public` |
| `REDIS_URL` | Redis connection URI | `redis://redis:6379` |
| `PROVIDER_API_URL` | External AI-call API endpoint | `https://provider.com/api/v1/calls` |
| `WEBHOOK_PUBLIC_URL` | Webhook endpoint shared with provider | `http://localhost:3000/callbacks/call-status` |
| `WEBHOOK_HMAC_SECRET` | Shared secret for callback signatures | `replace-with-strong-secret` |
| `GLOBAL_MAX_CONCURRENCY` | Maximum concurrent calls across cluster | `30` |
| `PER_PHONE_INFLIGHT_TTL_SEC` | Lock TTL per phone number | `900` |
| `MAX_ATTEMPTS` | Retry attempts before failure | `3` |
| `BASE_BACKOFF_MS` | Base backoff duration in ms | `10000` |
| `PENDING_EXPIRATION_MINUTES` | Age threshold for expiring pending calls | `30` |

---

## Setup & Installation

### Docker Workflow

```bash
cp .env.example .env
docker compose build --no-cache
docker compose up -d
docker compose exec api npx prisma migrate deploy
```

Services:
- API: http://localhost:3000
- Swagger UI: http://localhost:3000/docs
- Prometheus metrics: http://localhost:3000/metrics/prometheus

### Local Development (without Docker)

```bash
cp .env.example .env
npm install
npm run prisma:generate
npx prisma migrate dev --name init
npm run dev         # start API
npm run dev:worker  # start worker (separate terminal)
```

Ensure PostgreSQL and Redis instances are reachable as configured in `.env`.

---

## Database & Prisma Commands

- Deploy migrations inside Docker: `docker compose exec api npx prisma migrate deploy`
- Development migrations: `npx prisma migrate dev`
- Generate client: `npm run prisma:generate`
- Inspect data: `npx prisma studio`

---

## API Reference

### POST /calls

Request:
```json
{
  "to": "+966500000001",
  "scriptId": "welcomeFlow",
  "metadata": { "locale": "ar-SA" }
}
```

Response `201`:
```json
{
  "id": "b8bf0ff7-1a08-45fc-9d65-3a2a4861c62a",
  "to": "+966500000001",
  "scriptId": "welcomeFlow",
  "metadata": { "locale": "ar-SA" },
  "status": "PENDING",
  "attempts": 0,
  "lastError": null,
  "createdAt": "2025-10-24T01:05:00.000Z",
  "startedAt": null,
  "endedAt": null,
  "providerCallId": null,
  "durationSec": null
}
```

### GET /calls/:id

Returns the call record (`200`) or `404` if missing.

### PATCH /calls/:id

Updates `to`, `scriptId`, or `metadata` when status is `PENDING`.

Response codes: `200` success, `400` invalid payload, `404` not found, `409` conflict when status not pending.

### GET /calls

Supports `status`, `limit`, and `offset` query parameters.

Response:
```json
{
  "items": [/* Call objects */],
  "limit": 20,
  "offset": 0,
  "total": 42
}
```

### POST /callbacks/call-status

Headers:
```
Content-Type: application/json
X-Signature: sha256=<hmac>
```

Body:
```json
{
  "callId": "external-123",
  "status": "COMPLETED",
  "durationSec": 35,
  "completedAt": "2025-10-24T02:00:00Z"
}
```

Responses: `200` accepted, `400` validation error, `401` invalid signature, `404` call not found.

### GET /metrics

JSON payload:
```json
{
  "pending": 0,
  "inProgress": 3,
  "completed": 12,
  "failed": 1,
  "expired": 0,
  "total": 16
}
```

### Other Endpoints

- `GET /metrics/prometheus` — Prometheus exposition
- `GET /health` — service availability probe
- `GET /openapi.json` or `/docs` — OpenAPI specification and Swagger UI

---

## Local Testing (curl)

```bash
# Create a call
curl -X POST http://localhost:3000/calls \
  -H "Content-Type: application/json" \
  -d '{"to":"+966500000002","scriptId":"welcomeFlow"}'

# List pending calls with pagination
curl "http://localhost:3000/calls?status=PENDING&limit=10&offset=0"

# Trigger a simulated callback (sign using WEBHOOK_HMAC_SECRET)
body='{"callId":"external-1","status":"FAILED"}'
sig="sha256=$(node -e \"const crypto=require('crypto');console.log(crypto.createHmac('sha256', process.env.WEBHOOK_HMAC_SECRET).update('$body').digest('hex'))\")"
curl -X POST http://localhost:3000/callbacks/call-status \
  -H "Content-Type: application/json" \
  -H "x-signature: $sig" \
  -d "$body"

# Query metrics
curl http://localhost:3000/metrics
```

You can reproduce these requests in Thunder Client or Postman using the same headers and payloads.

---

## Worker & Concurrency Notes

- The worker uses Redis to hold a global semaphore ensuring at most `GLOBAL_MAX_CONCURRENCY` calls are `IN_PROGRESS`.
- Per-phone locks are maintained with `SET` + `NX` and TTL, preventing simultaneous calls to the same number.
- Call selection is transactional via `FOR UPDATE SKIP LOCKED`, ensuring a single worker acquires each job.
- On provider invocation failures the worker increments attempts, applies exponential backoff (`computeBackoffMs`), and retries until `MAX_ATTEMPTS` is reached. It then sets status to `FAILED` with the last error.
- Pending calls older than `PENDING_EXPIRATION_MINUTES` are marked `EXPIRED` to avoid indefinite queueing.
- In non-production environments the worker simulates provider callbacks by sending a signed payload using the configured `WEBHOOK_HMAC_SECRET`.

---

## Troubleshooting

- Use `docker compose ps` to verify Postgres, Redis, API, and worker containers are healthy.
- After rebuilding Docker images, rerun `docker compose exec api npx prisma migrate deploy`.
- Inspect worker logs: `docker logs ebra_worker`.
- Ensure API and worker share the same `WEBHOOK_HMAC_SECRET` value.
- If developing without Docker, confirm local PostgreSQL and Redis credentials match `.env`.

---

## Credits

Developed by Lara Madkhali
