# SerialAV production deploy checklist

Target: **Vercel** (Next.js) + **managed Postgres** (Neon or Supabase) + **S3-compatible storage** (R2 / S3 / Supabase Storage).

## Pilot launch (do this before charging)

Keep **self-serve off** until Stripe and counsel are ready: `NEXT_PUBLIC_SELF_SERVE=0`.

1. **Identity** — set `NEXT_PUBLIC_COMPANY_NAME` and `NEXT_PUBLIC_CONTACT_EMAIL` to the real entity (footer + legal pages).
2. **Counsel** — review `/terms` and `/privacy` (`LEGAL_TODO.md`). Draft banners stay until sign-off.
3. **Secrets** — `SESSION_SECRET` and `ADMIN_TOKEN` from `openssl rand -hex 32`; never commit `.env`. **Required before go-live** — the footer **Dash** link opens `/admin` (owner CRM); login is locked until both secrets are set. Do not ship with empty/placeholder tokens.
4. **Stripe (live or test matching prices)**  
   - Products + recurring prices → `STRIPE_PRICE_STARTER` / `_PROFESSIONAL` / `_ENTERPRISE`  
   - `STRIPE_SECRET_KEY` + webhook `https://<domain>/api/webhooks/stripe` → `STRIPE_WEBHOOK_SECRET`  
   - Events: `checkout.session.completed`, `customer.subscription.created|updated|deleted`, `invoice.paid`, `invoice.payment_failed`  
   - **`BILLING_DEV_MOCK=0`** in production (doctor fails if mock is on)
5. **AI + storage** — `ANTHROPIC_API_KEY` set; leave `AI_MODE` unset; configure `STORAGE_*` for uploads.
6. **Demo org for sales** — against staging DB: `npm run seed:demo` then walk the printed verify URLs + Connect with `demo-credentials.json`.
7. **Gates**

```bash
NODE_ENV=production npm run doctor   # or doctor against prod env locally
npm run ui:audit
npm run smoke                        # server up; set NEXT_PUBLIC_APP_URL to staging
npm run test:e2e
```

Do **not** turn `NEXT_PUBLIC_SELF_SERVE=1` until steps 2–5 are done.

## 1. Database

1. Create a Postgres project (Neon or Supabase).
2. Copy the **pooled** connection string → `DATABASE_URL`.
3. Copy the **direct** (non-pooled) connection string → `DIRECT_URL` (required for `prisma migrate deploy`). For local Postgres without a pooler, set `DIRECT_URL` to the same value as `DATABASE_URL`.
4. On first deploy, `npm run vercel-build` runs `prisma migrate deploy` then `next build`.

### Database backups (required before pilots)

**Provider automatic backups + PITR (primary):**

| Provider | Where | What to enable | Retention |
| --- | --- | --- | --- |
| **Neon** | Console → project → Branches / Restore | Point-in-time restore / history (plan-dependent) | Use at least **7 days** history on paid plans; confirm in the Billing/Plan UI |
| **Supabase** | Dashboard → Database → Backups | Daily backups + **PITR** on Pro | Confirm **7+ days** PITR retention in the plan |

Verify: create a scratch restore (branch or PITR) and run `npm run org:chain -- <orgId>` against it — see `docs/RESTORE.md`.

**Nightly logical dump (secondary, off by default):**

Workflow: `.github/workflows/db-backup.yml` (encrypted `pg_dump` → S3-compatible bucket).

1. Create an age keypair (`age-keygen`). Store the **private** key offline; put the **public** key in GitHub secret `BACKUP_AGE_PUBLIC_KEY`.
2. GitHub → Settings → Secrets and variables → Actions — add secret **names** (values never in the repo):

| Secret name | Purpose |
| --- | --- |
| `BACKUP_DATABASE_URL` | Direct Postgres URL used only by the dump job |
| `BACKUP_AGE_PUBLIC_KEY` | age recipient for encrypting the dump |
| `BACKUP_S3_ENDPOINT` | S3-compatible endpoint |
| `BACKUP_S3_BUCKET` | Bucket for encrypted dumps |
| `BACKUP_S3_ACCESS_KEY_ID` | Upload access key |
| `BACKUP_S3_SECRET_ACCESS_KEY` | Upload secret |
| `BACKUP_S3_REGION` | Optional region (default `auto`) |

3. GitHub → Variables → set `ENABLE_DB_BACKUP=true` to turn the nightly job on. Leave unset/false until secrets are ready.
4. Trigger **Database backup** via `workflow_dispatch` once and confirm an object appears under `db/YYYY/MM/DD/`.

Restore steps: `docs/RESTORE.md`.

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
| `PUBLIC_CHECK_ENABLED` | `1` to enable free `/check`; `0` kill switch (default off) |
| `PUBLIC_CHECK_IP_DAILY` / `_GLOBAL_DAILY` | Abuse caps (default 5 / 100) |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile for `/check` |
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

Uptime: point a free monitor (UptimeRobot, Better Stack, Cronitor) at **`GET /api/health`**.

JSON booleans only (no secret values): `ok`, `database`, `storage`, `config`, plus compat fields `db`, `stripeConfigured`, `storageConfigured`, `emailConfigured`, `sentryConfigured`. Alert on non-200 or `ok: false`.

### Error alerts (Sentry)

1. Set `SENTRY_DSN` (and optionally `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_RELEASE`) in Vercel.
2. Server routes capture analysis failures, storage errors, email failures, Stripe webhook failures, and AI daily-cap hits. Events are tagged with `organizationId` (id only) and `release`. Request bodies, cookies, Authorization headers, PDFs, and signing material are scrubbed before send.
3. In the Sentry project → **Alerts**, create rules that email the owner:

| Rule | Condition (suggested) |
| --- | --- |
| Error spike | Number of errors rises abnormally (project default spike) |
| Analysis failures | Tag `area:analyze` or message contains analysis failure |
| Webhook failures | Tag `area:stripe_webhook` |
| Daily AI cap | Tag `area:ai_cap` |
| Storage errors | Tag `area:storage` |

Route all of the above to the owner email (Sentry → Settings → Developer Settings / notification integrations). Structured JSON logs with the same events also go to the server console (`analysis_failure`, `webhook_failure`, `ai_cap_hit`, `storage_error`, `email_failure`) — counts/ids only.

## 6. Build notes

- Certificate analyze / uploads use `maxDuration = 60` and `runtime = "nodejs"`.
- Local OCR (`tesseract.js`, `@napi-rs/canvas`) stays in `serverExternalPackages` and is a **fallback** when Anthropic is unset or `AI_MODE=local` — do not set `AI_MODE=local` in production.
- Vercel build command: `npm run vercel-build` (or set in project settings).
