import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/require-admin";
import { adminAttributeCreateSchema, formatZodError } from "@/lib/validation";
import { getClientIp } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";
import { getProductAttributes } from "@/lib/catalogue-options";

// ADMIN: list all extra details (including hidden).
export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  return NextResponse.json(await getProductAttributes(true));
}

// ADMIN: create an extra detail.
export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const body = await req.json().catch(() => ({}));
  const parsed = adminAttributeCreateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  const a = parsed.data;

  const maxSort = await prisma.productAttribute.aggregate({ _max: { sortOrder: true } });
  const created = await prisma.productAttribute.create({
    data: {
      name: a.name,
      options: JSON.stringify(a.options || []),
      sortOrder: a.sortOrder ?? (maxSort._max.sortOrder ?? -1) + 1,
      active: a.active !== false,
    },
  });
  await logAudit("product_attribute.create", `Created extra detail "${created.name}"`, getClientIp(req));
  return NextResponse.json(created, { status: 201 });
}
