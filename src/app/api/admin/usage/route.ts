import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import {
  getAdminUsageRows,
  usageRowsToCsv,
  type AdminUsageSortKey,
} from "@/lib/orgActivity";

export const dynamic = "force-dynamic";

const SORTS = new Set<AdminUsageSortKey>([
  "name",
  "plan",
  "createdAt",
  "lastActiveAt",
  "activeDaysLast30",
  "checks",
  "uploads",
  "apiCalls",
  "partsRegistered",
  "estimatedAiCostUsd",
  "stalled",
]);

export async function GET(req: Request) {
  if (!requireAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const sortRaw = url.searchParams.get("sort") ?? "lastActiveAt";
  const sort = SORTS.has(sortRaw as AdminUsageSortKey) ? (sortRaw as AdminUsageSortKey) : "lastActiveAt";
  const dir = url.searchParams.get("dir") === "asc" ? "asc" : "desc";
  const format = (url.searchParams.get("format") ?? "json").toLowerCase();

  const rows = await getAdminUsageRows({ sort, dir });

  if (format === "csv") {
    return new NextResponse(usageRowsToCsv(rows), {
      status: 200,
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": 'attachment; filename="org-usage.csv"',
        "cache-control": "no-store",
      },
    });
  }

  return NextResponse.json({ rows, sort, dir });
}
