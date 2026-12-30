import { NextResponse } from "next/server";
import { orgFromRequest } from "@/lib/auth";
import { isFail, type Fail } from "@/lib/eventService";
import { withApiVersion } from "@/lib/apiVersion";

export const unauthorized = () =>
 withApiVersion(
  NextResponse.json({ error: "Missing or invalid API key (Authorization: Bearer pp_live_...)" }, { status: 401 })
 );

export function send(result: object | Fail) {
 if (isFail(result)) return withApiVersion(NextResponse.json({ error: result.error }, { status: result.status }));
 const { status, ...rest } = result as { status?: number };
 return withApiVersion(NextResponse.json(rest, { status: status ?? 200 }));
}

export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
 try { return await req.json(); } catch { return null; }
}
export { orgFromRequest };
