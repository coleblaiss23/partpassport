import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { adminTenantDirectory } from "@/lib/adminData";
import { prisma } from "@/lib/prisma";
import type { PlanId } from "@/lib/planLimits";
import { readJson } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!requireAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const tenants = await adminTenantDirectory();
  return NextResponse.json({ tenants });
}

export async function PATCH(req: Request) {
  if (!requireAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await readJson(req);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const id = typeof body.id === "string" ? body.id : "";
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const data: {
    plan?: PlanId;
    subStatus?: string | null;
    active?: boolean;
    currentPeriodEnd?: Date | null;
  } = {};

  if (typeof body.plan === "string") {
    if (!["STARTER", "PROFESSIONAL", "ENTERPRISE", "PILOT", "PRO"].includes(body.plan)) {
      return NextResponse.json(
        { error: "plan must be STARTER, PROFESSIONAL, or ENTERPRISE" },
        { status: 400 },
      );
    }
    const { normalizePlanId } = await import("@/lib/planLimits");
    data.plan = normalizePlanId(body.plan);
  }

  if (typeof body.lifetime === "boolean") {
    if (body.lifetime) {
      data.subStatus = "lifetime";
      data.currentPeriodEnd = null;
    } else {
      data.subStatus = "active";
    }
  } else if (typeof body.subStatus === "string") {
    const allowed = ["active", "trialing", "past_due", "canceled", "unpaid", "lifetime", "comp"];
    if (!allowed.includes(body.subStatus)) {
      return NextResponse.json({ error: "Invalid subStatus" }, { status: 400 });
    }
    data.subStatus = body.subStatus;
  } else if (data.plan) {
    // Changing plan alone reactivates paid status unless already lifetime — preserve lifetime.
    const existing = await prisma.organization.findUnique({
      where: { id },
      select: { subStatus: true },
    });
    const s = (existing?.subStatus ?? "").toLowerCase();
    if (s !== "lifetime" && s !== "comp" && s !== "complimentary") {
      data.subStatus = "active";
    }
  }

  if (typeof body.active === "boolean") data.active = body.active;

  if (!Object.keys(data).length) {
    return NextResponse.json({ error: "No changes" }, { status: 400 });
  }

  const org = await prisma.organization.update({ where: { id }, data });
  await prisma.auditLog.create({
    data: {
      organizationId: id,
      action: typeof body.lifetime === "boolean" ? "ADMIN_LIFETIME_UPDATED" : "ADMIN_ORG_UPDATED",
      meta: JSON.stringify({ ...data, by: "admin-dashboard" }),
    },
  });
  return NextResponse.json({
    organization: {
      id: org.id,
      name: org.name,
      plan: org.plan,
      subStatus: org.subStatus,
      active: org.active,
      lifetime:
        org.subStatus === "lifetime" ||
        org.subStatus === "comp" ||
        org.subStatus === "complimentary",
    },
  });
}
