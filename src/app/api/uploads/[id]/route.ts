import { NextResponse } from "next/server";
import { getSessionOrg } from "@/lib/sessionOrg";
import { prisma } from "@/lib/prisma";
import { getStorage, storageUnavailableReason } from "@/lib/storage";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Authenticated download — never expose public object URLs. */
export async function GET(
  _request: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const org = await getSessionOrg();
  if (!org) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const unavailable = storageUnavailableReason();
  if (unavailable) {
    return NextResponse.json({ error: unavailable }, { status: 503 });
  }

  const { id } = await ctx.params;
  const upload = await prisma.documentUpload.findFirst({
    where: { id, organizationId: org.id },
  });
  if (!upload) return NextResponse.json({ error: "Not found" }, { status: 404 });

  let buf: Buffer | null;
  try {
    buf = await getStorage().get(upload.storageKey);
  } catch (e) {
    console.error("[uploads/get]", e);
    return NextResponse.json({ error: "Could not read file" }, { status: 502 });
  }
  if (!buf) return NextResponse.json({ error: "File missing from storage" }, { status: 404 });

  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type": upload.mimeType || "application/octet-stream",
      "Content-Length": String(buf.length),
      "Content-Disposition": `attachment; filename="${upload.fileName.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

export async function DELETE(
  _request: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const org = await getSessionOrg();
  if (!org) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await ctx.params;
  const upload = await prisma.documentUpload.findFirst({
    where: { id, organizationId: org.id },
  });
  if (!upload) return NextResponse.json({ error: "Not found" }, { status: 404 });

  try {
    if (!storageUnavailableReason()) {
      await getStorage().delete(upload.storageKey);
    }
  } catch (e) {
    console.warn("[uploads/delete] storage delete failed", e);
  }

  await prisma.documentUpload.delete({ where: { id: upload.id } });
  return NextResponse.json({ ok: true });
}
