# SerialAV HTTP API

Integration API for connecting shop / MRO systems to SerialAV.  
**Version policy:** responses from API-key routes include `X-API-Version: 1`. No breaking changes without a new version number and advance notice.

Documents checked by SerialAV reflect **record consistency only; not an airworthiness determination.**

## Authentication

Stable integration routes accept:

```http
Authorization: Bearer pp_live_<48 hex chars>
```

Create keys in the dashboard under **Settings → API keys** (browser session only). Keys are scoped to one organization. Revoked keys are rejected.

The same routes also accept the browser session cookie for first-party UI. Integrations should use Bearer keys.

Admin-only routes use `x-admin-token` / the admin cookie and are **not** part of the customer integration surface.

## Error format

Most routes return:

```json
{ "error": "human-readable message" }
```

with an appropriate HTTP status (`401`, `402`, `429`, `4xx`, `5xx`). Some routes add extras (for example `usage` + `upgradeUrl` on plan-limit `402` from certificate analyze).

## Rate limits

| Route | Limit |
| --- | --- |
| `POST /api/certificates/analyze` | 20 requests / minute / organization |
| `POST /api/parts/batch` and `…/batch/prepare` | 120 requests / minute / organization |
| Public `GET /api/verify/…` | 60 requests / minute / IP |

Other API-key routes currently have no additional per-route limit (global infrastructure limits may still apply). `429` responses use `{ "error": "…" }`.

## Pagination

None of the stable write routes paginate. `GET /api/organizations` returns the full active-organization list (id + name). Public verify returns up to 200 recent events in the payload while verifying the full chain (capped).

## Stable routes

### `GET /api/health`

Public liveness. Booleans only — no secret values.

```bash
curl -sS https://<host>/api/health
```

```json
{
  "ok": true,
  "database": true,
  "storage": true,
  "config": true,
  "db": true,
  "stripeConfigured": true,
  "storageConfigured": true,
  "emailConfigured": false,
  "sentryConfigured": false
}
```

### `GET /api/organizations`

Auth: Bearer API key (or session). Lists active organizations for transfer destinations.

```bash
curl -sS -H "Authorization: Bearer pp_live_…" https://<host>/api/organizations
```

```json
{ "organizations": [{ "id": "…", "name": "…" }] }
```

Header: `X-API-Version: 1`

### `POST /api/parts/prepare`

Auth: Bearer. Plan gate on monthly registrations. Builds an unsigned draft for a new part (`CREATED`).

```bash
curl -sS -X POST https://<host>/api/parts/prepare \
  -H "Authorization: Bearer pp_live_…" \
  -H "Content-Type: application/json" \
  -d '{"partNumber":"PN-1","serialNumber":"S1","description":"Bolt","certificateHash":null}'
```

Success includes `{ "draft": { … } }` (and optional `warning`). Client must Ed25519-sign `{ partId, eventHash, timestamp }` with the org private key (browser vault / offline signer) — **never send the private key to the server.**

### `POST /api/parts`

Auth: Bearer. Commits a signed `CREATED` draft.

```bash
curl -sS -X POST https://<host>/api/parts \
  -H "Authorization: Bearer pp_live_…" \
  -H "Content-Type: application/json" \
  -d '{"draft":{…},"signature":"<base64 Ed25519>"}'
```

Success `201`: `{ "part": {…}, "event": {…} }` (shape via `send()` — no top-level `ok`).

### `POST /api/parts/{id}/events/prepare`

Auth: Bearer. Prepares the next custody event draft for an existing part (not `CREATED`).

### `POST /api/parts/{id}/events`

Auth: Bearer. Commits a signed non-`CREATED` event. `CREATED` on this route is rejected.

### `POST /api/parts/batch/prepare` / `POST /api/parts/batch`

Auth: Bearer. Bulk prepare / commit. Rate limit 120/min. Response shape is a batch results object (see OpenAPI).

### `POST /api/certificates/analyze`

Auth: Bearer. Multipart PDF upload. Rate limit 20/min. Monthly check gate + global AI daily cap.

```bash
curl -sS -X POST https://<host>/api/certificates/analyze \
  -H "Authorization: Bearer pp_live_…" \
  -F "file=@./sample-8130.pdf;type=application/pdf"
```

Success includes `id`, `mode`, `certificateHash`, `extracted`, `redFlags`, `avl`, `usage`. Findings are for human review — record consistency only; not an airworthiness determination.

### `GET /api/verify/{partNumber}/{serial}`

Public (no API key). Returns chain validity + recent events. Cached briefly at the edge.

```bash
curl -sS https://<host>/api/verify/PN-1/S1
```

## Webhooks (customer outbound)

**Planned — not shipped.** The database has a `WebhookEndpoint` model and Enterprise plans list a `webhooks` feature flag, but there is no delivery pipeline or signature verification API yet. Do not build against outbound webhooks until a versioned announcement.

Inbound Stripe billing webhooks (`POST /api/webhooks/stripe`) are for SerialAV’s own billing, not customer integrations.

## OpenAPI

Machine-readable contract: [`docs/openapi.yaml`](./openapi.yaml). Contract tests fail if a documented path disappears or a documented response field is removed from the fixture shape.

## Planned changes

Documented as-is; not changing behavior in this release:

1. Unify unauthorized messages (`Unauthorized` vs Bearer wording) across session-only and API-key routes.
2. Add a consistent `{ "ok": true }` envelope (or document forever without it) — parts `send()` omits `ok`.
3. Add pagination if `GET /api/organizations` grows large for Enterprise multi-shop.
4. Ship signed outbound webhooks with versioned event names and HMAC verification.
5. Per-route rate limits on remaining API-key writes.
