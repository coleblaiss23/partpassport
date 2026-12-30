# Restore a SerialAV database backup

Use this after a provider outage or to verify that backups are usable. Always restore into a **scratch** database first — never overwrite production until the restore has been verified.

## 1. Prefer provider point-in-time recovery (PITR)

### Neon

1. Neon Console → project → **Branches** (or **Backups**, depending on plan).
2. Create a restore branch / PITR branch at the desired timestamp.
3. Copy the restored branch connection strings (pooled + direct).
4. Point a local `.env.restore` at those URLs (do not change production env).

### Supabase

1. Supabase Dashboard → **Database** → **Backups**.
2. Confirm PITR / daily backups are enabled and note retention (Pro typically 7+ days PITR).
3. Restore to a new project or download a logical backup per Supabase docs.
4. Point `.env.restore` at the scratch database.

Confirm automatic backups and retention in the provider UI (see `DEPLOY.md` § Database backups).

## 2. Restore a logical dump (GitHub Actions / `pg_dump`)

Nightly encrypted dumps (when enabled) land in the backup bucket as `db/YYYY/MM/DD/partpassport-….dump.age`.

```bash
# Download the .age object from your S3-compatible bucket (R2 / S3 / Supabase Storage).
# Decrypt with the matching age private key (never commit the private key).
age -d -i backup-age-key.txt -o partpassport.dump partpassport.dump.age

# Restore into an empty scratch database
export SCRATCH_DATABASE_URL="postgresql://…"
pg_restore --clean --if-exists --no-owner --dbname="$SCRATCH_DATABASE_URL" partpassport.dump
```

Apply any migrations newer than the dump if needed:

```bash
DATABASE_URL="$SCRATCH_DATABASE_URL" DIRECT_URL="$SCRATCH_DATABASE_URL" npx prisma migrate deploy
```

## 3. Verify hash chains still verify

Pick an organization id that existed before the backup (`npm run org:list` against the scratch DB, or query `Organization`).

```bash
# Against the scratch database
DATABASE_URL="$SCRATCH_DATABASE_URL" DIRECT_URL="$SCRATCH_DATABASE_URL" \
  npm run org:chain -- <organizationId>
```

`org:chain` walks every part with events for that org and runs the same hash-chain + signature checks as public verify. Exit code `0` means all chains valid; `2` means at least one broken chain.

Optional spot-check via the API (point `NEXT_PUBLIC_APP_URL` / server at a staging instance wired to the scratch DB):

```bash
curl -sS "$NEXT_PUBLIC_APP_URL/api/verify/<partNumber>/<serialNumber>" | jq '.valid, .eventsCount'
```

Notes:

- `npm run org:verify` marks an organization as FAA/EASA **verified** in CRM — that is **not** a hash-chain check. Use `npm run org:chain` after restores.
- Private signing keys are never in the database restore; browser vaults are separate. Chain verification only needs the stored public keys + event rows.

## 4. Promote carefully

Only after `org:chain` is clean for a sample of pilot orgs:

1. Schedule a maintenance window.
2. Restore/promote using the provider’s documented cutover (or swap connection strings).
3. Re-run `GET /api/health` and `npm run org:chain` against production.
