/**
 * Verify hash chains for every part that has events recorded by an organization.
 * Used after a database restore to confirm signed history still verifies.
 *
 * Usage: npm run org:chain -- <organizationId>
 */
import { PrismaClient } from "@prisma/client";
import { checkChain } from "../src/lib/chainCheck";

const prisma = new PrismaClient();
const orgId = process.argv[2];

if (!orgId) {
  console.error("Usage: npm run org:chain -- <organizationId>");
  process.exit(1);
}

async function main() {
  const org = await prisma.organization.findUnique({
    where: { id: orgId },
    select: { id: true, name: true, publicKey: true },
  });
  if (!org) {
    console.error("Organization not found:", orgId);
    process.exit(1);
  }

  const partIds = await prisma.partEvent.findMany({
    where: { organizationId: orgId },
    distinct: ["partId"],
    select: { partId: true },
  });

  let ok = 0;
  let bad = 0;
  for (const { partId } of partIds) {
    const part = await prisma.part.findUnique({
      where: { id: partId },
      select: { partNumber: true, serialNumber: true },
    });
    const events = await prisma.partEvent.findMany({
      where: { partId },
      orderBy: { seq: "asc" },
      include: { organization: { select: { publicKey: true } } },
    });
    const chain = checkChain(
      events.map((e) => ({ ...e, publicKey: e.organization.publicKey }))
    );
    const label = part ? `${part.partNumber}/${part.serialNumber}` : partId;
    if (chain.valid) {
      ok += 1;
      console.log(`OK  ${label} (${events.length} events)`);
    } else {
      bad += 1;
      console.error(`BAD ${label}: ${chain.reason ?? "invalid"} @ ${chain.brokenAtEventId ?? "?"}`);
    }
  }

  console.log(`\n${org.name}: ${ok} valid, ${bad} broken (${partIds.length} parts)`);
  if (bad > 0) process.exit(2);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
