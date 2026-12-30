import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { getFieldAccuracySummary } from "@/lib/ocrCorrections";

export const dynamic = "force-dynamic";

/** Admin accuracy summary — opt-in correction counts only (no document content). */
export async function GET(req: Request) {
  if (!requireAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const fields = await getFieldAccuracySummary();
  return NextResponse.json({ fields, windowDays: 30 });
}
