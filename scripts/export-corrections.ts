/**
 * Export opt-in OCR corrections (field names/values + document hash only).
 * Usage:
 *   npm run corrections:export
 *   npm run corrections:export -- --with-org
 *   npm run corrections:export -- --format=csv --out=./corrections.csv
 */
import { writeFileSync } from "fs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function arg(name: string): string | undefined {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : undefined;
}

function hasFlag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

function csvEscape(v: string | number | null | undefined): string {
  const s = v == null ? "" : String(v);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

async function main() {
  const withOrg = hasFlag("with-org");
  const format = (arg("format") ?? "json").toLowerCase();
  const out =
    arg("out") ??
    (format === "csv" ? "corrections-export.csv" : "corrections-export.json");

  const rows = await prisma.ocrCorrection.findMany({
    orderBy: { createdAt: "desc" },
    take: 100_000,
    select: {
      id: true,
      organizationId: true,
      documentType: true,
      fieldName: true,
      originalValue: true,
      correctedValue: true,
      originalConfidence: true,
      readerModel: true,
      documentSha256: true,
      createdAt: true,
    },
  });

  const mapped = rows.map((r) => {
    const base: Record<string, unknown> = {
      id: r.id,
      documentType: r.documentType,
      fieldName: r.fieldName,
      originalValue: r.originalValue,
      correctedValue: r.correctedValue,
      originalConfidence: r.originalConfidence,
      readerModel: r.readerModel,
      documentSha256: r.documentSha256,
      createdAt: r.createdAt.toISOString(),
    };
    if (withOrg) base.organizationId = r.organizationId;
    return base;
  });

  if (format === "csv") {
    const headers = [
      ...(withOrg ? ["organizationId"] : []),
      "id",
      "documentType",
      "fieldName",
      "originalValue",
      "correctedValue",
      "originalConfidence",
      "readerModel",
      "documentSha256",
      "createdAt",
    ];
    const lines = [headers.join(",")];
    for (const row of mapped) {
      lines.push(headers.map((h) => csvEscape(row[h] as string | number | null)).join(","));
    }
    writeFileSync(out, lines.join("\n") + "\n", "utf8");
  } else {
    writeFileSync(out, JSON.stringify(mapped, null, 2) + "\n", "utf8");
  }

  console.log(`Wrote ${mapped.length} corrections to ${out}${withOrg ? " (with org ids)" : ""}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
