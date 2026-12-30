import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { readJson } from "@/lib/api";
import { createDiscountCode, listDiscountCodes, normalizeDiscountCode } from "@/lib/discounts";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!requireAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const codes = await listDiscountCodes();
  return NextResponse.json({
    codes: codes.map((c) => ({
      ...c,
      expiresAt: c.expiresAt?.toISOString() ?? null,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    })),
  });
}

export async function POST(req: Request) {
  if (!requireAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await readJson(req);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });

  try {
    const percentOff = Number(body.percentOff);
    const maxRedemptions =
      body.maxRedemptions === null || body.maxRedemptions === "" || body.maxRedemptions === undefined
        ? null
        : Number(body.maxRedemptions);
    const expiresAt =
      typeof body.expiresAt === "string" && body.expiresAt
        ? new Date(body.expiresAt)
        : null;
    const created = await createDiscountCode({
      code: String(body.code ?? ""),
      percentOff,
      maxRedemptions:
        maxRedemptions != null && Number.isFinite(maxRedemptions) ? maxRedemptions : null,
      expiresAt: expiresAt && !Number.isNaN(expiresAt.getTime()) ? expiresAt : null,
      notes: typeof body.notes === "string" ? body.notes : null,
    });
    return NextResponse.json({
      code: {
        ...created,
        expiresAt: created.expiresAt?.toISOString() ?? null,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
      },
    });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}

export async function PATCH(req: Request) {
  if (!requireAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await readJson(req);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const id = typeof body.id === "string" ? body.id : "";
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const data: { active?: boolean; notes?: string | null } = {};
  if (typeof body.active === "boolean") data.active = body.active;
  if (typeof body.notes === "string" || body.notes === null) data.notes = body.notes;

  if (!Object.keys(data).length) {
    return NextResponse.json({ error: "No changes" }, { status: 400 });
  }

  const updated = await prisma.discountCode.update({ where: { id }, data });
  return NextResponse.json({
    code: {
      ...updated,
      expiresAt: updated.expiresAt?.toISOString() ?? null,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    },
  });
}

export async function DELETE(req: Request) {
  if (!requireAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await readJson(req);
  const id = typeof body?.id === "string" ? body.id : "";
  const code = typeof body?.code === "string" ? normalizeDiscountCode(body.code) : "";
  if (!id && !code) return NextResponse.json({ error: "id or code required" }, { status: 400 });

  if (id) {
    await prisma.discountCode.delete({ where: { id } });
  } else {
    await prisma.discountCode.delete({ where: { code } });
  }
  return NextResponse.json({ ok: true });
}
