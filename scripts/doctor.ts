// npm run doctor   Checks environment variables and database health before you test or deploy.
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
let fails = 0;
const out = (level: "PASS" | "WARN" | "FAIL", msg: string) => {
  if (level === "FAIL") fails++;
  console.log(`${level}  ${msg}`);
};
const env = (k: string) => process.env[k] ?? "";
const prod = env("NODE_ENV") === "production";

(async () => {
  console.log("Environment");
  env("DATABASE_URL").startsWith("postgres")
    ? out("PASS", "DATABASE_URL is a Postgres URL")
    : out("FAIL", "DATABASE_URL missing or not postgresql://");
  env("DIRECT_URL")
    ? out("PASS", "DIRECT_URL set (migrations)")
    : out(prod ? "FAIL" : "WARN", "DIRECT_URL missing — set to the non-pooled Postgres URL (or same as DATABASE_URL locally)");

  if (prod) {
    if (env("SESSION_SECRET").length < 32)
      out("FAIL", "SESSION_SECRET must be 32+ characters in production");
    else out("PASS", "SESSION_SECRET is strong");
    if (env("ADMIN_TOKEN").length < 16)
      out("FAIL", "ADMIN_TOKEN must be 16+ characters in production");
    else out("PASS", "ADMIN_TOKEN length ok");
    if (!env("DATABASE_URL")) out("FAIL", "DATABASE_URL required in production");
    const mock = env("BILLING_DEV_MOCK").toLowerCase();
    if (mock === "1" || mock === "true" || mock === "on" || mock === "yes")
      out("FAIL", "BILLING_DEV_MOCK must be off in production");
    else out("PASS", "BILLING_DEV_MOCK is not enabled");
    if (env("STRIPE_SECRET_KEY") && !env("STRIPE_WEBHOOK_SECRET"))
      out("FAIL", "STRIPE_WEBHOOK_SECRET required when Stripe is configured");
    if (!env("NEXT_PUBLIC_COMPANY_NAME") || !env("NEXT_PUBLIC_CONTACT_EMAIL"))
      out("FAIL", "NEXT_PUBLIC_COMPANY_NAME and NEXT_PUBLIC_CONTACT_EMAIL required in production");
  } else {
    env("ADMIN_TOKEN").length >= 32
      ? out("PASS", "ADMIN_TOKEN is strong")
      : out("WARN", "ADMIN_TOKEN should be 32+ characters (openssl rand -hex 32)");
    env("SESSION_SECRET").length >= 32
      ? out("PASS", "SESSION_SECRET is strong")
      : out("FAIL", "SESSION_SECRET missing or under 32 characters");
  }

  const aiMode = env("AI_MODE");
  if (prod && (aiMode === "local" || aiMode === "mock"))
    out(
      "FAIL",
      `AI_MODE=${aiMode} in production uses Tesseract instead of Claude. Unset AI_MODE and set ANTHROPIC_API_KEY.`
    );
  else if (aiMode === "mock")
    out("WARN", "AI_MODE=mock is treated as local; leave AI_MODE unset in production");
  else if (aiMode === "off") out("WARN", "AI_MODE=off: certificate analysis is disabled");
  else if (aiMode === "local")
    out("PASS", "AI_MODE=local (dev OCR only; do not set this in production)");
  else
    env("ANTHROPIC_API_KEY")
      ? out("PASS", "ANTHROPIC_API_KEY set (Claude extraction)")
      : out(
          prod ? "FAIL" : "PASS",
          prod
            ? "No ANTHROPIC_API_KEY: production certificate analysis is off"
            : "No ANTHROPIC_API_KEY: development defaults to local PDF text extraction"
        );

  const model = env("ANTHROPIC_MODEL").trim();
  if (model === "claude-sonnet-4-20250514")
    out(
      "FAIL",
      "ANTHROPIC_MODEL is stale (claude-sonnet-4-20250514). Set ANTHROPIC_MODEL=claude-sonnet-5-5 or unset it to use that default."
    );
  else if (model) out("PASS", `ANTHROPIC_MODEL=${model}`);
  else out("PASS", "ANTHROPIC_MODEL unset; runtime default is claude-sonnet-5-5");

  env("NEXT_PUBLIC_APP_URL") && !(prod && env("NEXT_PUBLIC_APP_URL").includes("localhost"))
    ? out("PASS", "NEXT_PUBLIC_APP_URL set")
    : out("WARN", "NEXT_PUBLIC_APP_URL missing or localhost");

  if (!prod) {
    env("NEXT_PUBLIC_COMPANY_NAME") && env("NEXT_PUBLIC_CONTACT_EMAIL")
      ? out("PASS", "Company identity set (legal pages / footer)")
      : out(
          "WARN",
          "Set NEXT_PUBLIC_COMPANY_NAME and NEXT_PUBLIC_CONTACT_EMAIL before charging (see LEGAL_TODO.md)"
        );
  }

  const selfServe = ["1", "true", "on", "yes"].includes(env("NEXT_PUBLIC_SELF_SERVE").toLowerCase());
  const stripeReady =
    !!env("STRIPE_SECRET_KEY") &&
    !!(env("STRIPE_PRICE_PROFESSIONAL") || env("STRIPE_PRICE_STARTER") || env("STRIPE_PRICE_PRO")) &&
    !!env("STRIPE_WEBHOOK_SECRET") &&
    !["1", "true", "on", "yes"].includes(env("BILLING_DEV_MOCK").toLowerCase());
  if (selfServe && !stripeReady)
    out(
      prod ? "FAIL" : "WARN",
      "NEXT_PUBLIC_SELF_SERVE is on but Stripe is incomplete (key + price + webhook + BILLING_DEV_MOCK=0). Keep SELF_SERVE=0 for pilot."
    );
  else if (selfServe)
    out("PASS", "Self-serve on with Stripe configured");
  else
    out("PASS", "Self-serve off (sales-led pilot)");

  env("NEXT_PUBLIC_STRIPE_PAYMENT_LINK")
    ? out("PASS", "Stripe Payment Link set")
    : out("WARN", "NEXT_PUBLIC_STRIPE_PAYMENT_LINK not set (pricing button falls back to request-access)");
  env("STRIPE_WEBHOOK_SECRET")
    ? out("PASS", "STRIPE_WEBHOOK_SECRET set")
    : out("WARN", "STRIPE_WEBHOOK_SECRET not set: paid plans will not activate automatically");
  if (
    env("STRIPE_SECRET_KEY") &&
    (env("STRIPE_PRICE_PROFESSIONAL") || env("STRIPE_PRICE_STARTER") || env("STRIPE_PRICE_PRO"))
  )
    out("PASS", "Stripe Checkout configured (STRIPE_SECRET_KEY + price id)");
  else if (env("STRIPE_SECRET_KEY"))
    out("WARN", "STRIPE_SECRET_KEY set but no STRIPE_PRICE_* id (checkout incomplete)");
  else
    out(
      prod ? "WARN" : "PASS",
      prod
        ? "STRIPE_SECRET_KEY not set: Manage billing button is off"
        : "Stripe unset: development uses local billing mock"
    );

  if (env("BILLING_DEV_MOCK") === "1" || env("BILLING_DEV_MOCK") === "true")
    out(prod ? "FAIL" : "PASS", "BILLING_DEV_MOCK enabled (browser plan switching)");
  else if (env("BILLING_DEV_MOCK") === "0" || env("BILLING_DEV_MOCK") === "off")
    out("PASS", "BILLING_DEV_MOCK disabled");

  const storageOk =
    env("STORAGE_ENDPOINT") &&
    env("STORAGE_BUCKET") &&
    env("STORAGE_ACCESS_KEY_ID") &&
    env("STORAGE_SECRET_ACCESS_KEY");
  storageOk
    ? out("PASS", "Object storage configured")
    : out(prod ? "FAIL" : "WARN", "STORAGE_* incomplete (uploads use local .data/ in non-production only)");

  env("RESEND_API_KEY") && env("EMAIL_FROM")
    ? out("PASS", "Resend email configured")
    : out("WARN", "RESEND_API_KEY / EMAIL_FROM unset (magic-link + welcome email skipped)");

  env("UPSTASH_REDIS_REST_URL")
    ? out("PASS", "Shared rate limiting (Upstash)")
    : out("WARN", "Rate limits are per server instance. Add Upstash for production");
  env("LEAD_WEBHOOK_URL")
    ? out("PASS", "Lead alerts enabled")
    : out("WARN", "LEAD_WEBHOOK_URL not set (check leads with npm run leads)");
  if (env("DISABLE_RATE_LIMIT") === "1")
    out(prod ? "FAIL" : "WARN", "DISABLE_RATE_LIMIT=1 is on (load testing only)");

  console.log("\nDatabase");
  try {
    await prisma.$queryRaw`SELECT 1`;
    out("PASS", "Connected");
    const counts = await Promise.all([
      prisma.organization.count(),
      prisma.apiKey.count(),
      prisma.part.count(),
      prisma.partEvent.count(),
      prisma.certificateCheck.count(),
      prisma.safetyFlag.count(),
      prisma.lead.count(),
      prisma.stripeEvent.count(),
    ]);
    out(
      "PASS",
      `Schema in sync. orgs ${counts[0]}, api keys ${counts[1]}, parts ${counts[2]}, events ${counts[3]}, checks ${counts[4]}, safety flags ${counts[5]}, leads ${counts[6]}`
    );
    const idx = await prisma.$queryRaw<{ indexname: string }[]>`SELECT indexname FROM pg_indexes WHERE tablename = 'PartEvent'`;
    idx.length >= 4
      ? out("PASS", `PartEvent has ${idx.length} indexes`)
      : out("WARN", "PartEvent indexes missing. Run npx prisma migrate dev");
    if (counts[3] > 0 && counts[5] === 0)
      out("WARN", "No safety flags imported yet (npm run flags:import -- file.csv)");
  } catch (e) {
    out(
      "FAIL",
      `Database problem: ${(e as Error).message.split("\n").pop()}. Run: npx prisma migrate dev`
    );
  }
  console.log(fails ? `\n${fails} problem(s) to fix` : "\nReady to test");
  process.exit(fails ? 1 : 0);
})().finally(() => prisma.$disconnect());
