// Usage: npm run org:create -- "Org Name" [STARTER|PROFESSIONAL|ENTERPRISE] [contact@email]
import { PrismaClient } from "@prisma/client";
import { createOrgWithKeys } from "../src/lib/orgs";
import { normalizePlanId, type PlanId } from "../src/lib/planLimits";
import { emailConfigured, sendEmail, welcomeEmailHtml } from "../src/lib/email";

const prisma = new PrismaClient();
const [name, planRaw = "STARTER", contactEmail] = process.argv.slice(2);
const plan = normalizePlanId(planRaw);
const allowed = ["STARTER", "PROFESSIONAL", "ENTERPRISE", "PILOT", "PRO"];
if (!name || !allowed.includes(planRaw.toUpperCase())) {
  console.error(
    'Usage: npm run org:create -- "Org Name" [STARTER|PROFESSIONAL|ENTERPRISE] [contact@email]'
  );
  process.exit(1);
}

(async () => {
  const { org, apiKey, privateKey } = await createOrgWithKeys(name, plan as PlanId, {
    contactEmail: contactEmail ?? null,
  });
  console.log("Organization ID:", org.id, `(plan: ${org.plan})`);
  if (org.contactEmail) console.log("Contact email:", org.contactEmail);
  console.log("API KEY (save now):", apiKey);
  console.log("\nPRIVATE KEY (save now, never stored):\n" + privateKey);

  if (org.contactEmail && emailConfigured()) {
    const base = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    await sendEmail({
      to: org.contactEmail,
      subject: "Welcome to PartPassport",
      html: welcomeEmailHtml({ orgName: org.name, setupUrl: `${base}/dashboard/setup` }),
    });
    console.log("Welcome email queued.");
  }
})().finally(() => prisma.$disconnect());
