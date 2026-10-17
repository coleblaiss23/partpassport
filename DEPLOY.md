# PartPassport production deploy checklist

Target: **Vercel** (Next.js) + **managed Postgres** (Neon or Supabase) + **S3-compatible storage** (R2 / S3 / Supabase Storage).

## 1. Database

1. Create a Postgres project (Neon or Supabase).
2. Copy the **pooled** connection string → `DATABASE_URL`.
3. Copy the **direct** (non-pooled) connection string → `DIRECT_URL` (required for `prisma migrate deploy`). For local Postgres without a pooler, set `DIRECT_URL` to the same value as `DATABASE_URL`.
4. On first deploy, `npm run vercel-build` runs `prisma migrate deploy` then `next build`.

## 2. Environment variables (Vercel)

Set at least:

| Variable | Notes |
| --- | --- |
| `DATABASE_URL` | Pooled Postgres URL |
| `DIRECT_URL` | Direct Postgres URL for migrations |
| `SESSION_SECRET` | `openssl rand -hex 32` (32+ chars) |
| `ADMIN_TOKEN` | `openssl rand -hex 16` minimum (16+) |
| `NEXT_PUBLIC_APP_URL` | `https://your.domain` (no trailing slash) |
| `NEXT_PUBLIC_COMPANY_NAME` | Legal entity name (footer / legal pages) |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Support / privacy contact |
| `NEXT_PUBLIC_SELF_SERVE` | `0` for pilot (sales-led); `1` for open signup |
| `ANTHROPIC_API_KEY` | Primary certificate analysis path |
| `BILLING_DEV_MOCK` | **Must be `0` in production** |
| `STRIPE_SECRET_KEY` | Live or test key matching price ids |
| `STRIPE_PRICE_STARTER` / `_PROFESSIONAL` / `_ENTERPRISE` | Price ids |
| `STRIPE_WEBHOOK_SECRET` | From Stripe webhook endpoint |
| `STORAGE_*` | See `.env.example` — required for document uploads |
| `RESEND_API_KEY` / `EMAIL_FROM` | Magic-link + welcome email |
| `UPSTASH_REDIS_REST_URL` / `_TOKEN` | Shared rate limits across instances |
| `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` | Optional error monitoring |
| `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` | Optional Plausible site domain |

Production guard: `npm run doctor` fails if `NODE_ENV=production` and secrets / `BILLING_DEV_MOCK` are wrong.

## 3. Stripe

1. Create Products + recurring Prices for Starter / Professional / Enterprise.
2. Put price ids in env (`STRIPE_PRICE_*`).
3. Webhook endpoint: `https://<domain>/api/webhooks/stripe`
4. Events: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`.

## 4. Storage

Configure S3-compatible credentials (`STORAGE_ENDPOINT`, `STORAGE_REGION`, `STORAGE_BUCKET`, `STORAGE_ACCESS_KEY_ID`, `STORAGE_SECRET_ACCESS_KEY`). Without them, production uploads return **503** (no silent `.data/` writes).

## 5. Verify

```bash
npm run doctor
npm run smoke          # against staging base URL
npm run test:e2e
```

Uptime: monitor **`GET /api/health`** (JSON: `ok`, `db`, `stripeConfigured`, `storageConfigured` — no secrets).

## 6. Build notes

- Certificate analyze / uploads use `maxDuration = 60` and `runtime = "nodejs"`.
- Local OCR (`tesseract.js`, `@napi-rs/canvas`) stays in `serverExternalPackages` and is a **fallback** when Anthropic is unset or `AI_MODE=local` — do not set `AI_MODE=local` in production.
- Vercel build command: `npm run vercel-build` (or set in project settings).
