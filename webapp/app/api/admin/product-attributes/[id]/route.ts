import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/require-admin";
import { adminAttributeUpdateSchema, formatZodError } from "@/lib/validation";
import { getClientIp } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";

// ADMIN: update an extra detail.
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const { id } = await params;
  const existing = await prisma.productAttribute.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Extra detail not found." }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const parsed = adminAttributeUpdateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  const a = parsed.data;

  const updated = await prisma.productAttribute.update({
    where: { id },
    data: {
      name: a.name ?? existing.name,
      options: a.options !== undefined ? JSON.stringify(a.options) : existing.options,
      sortOrder: a.sortOrder ?? existing.sortOrder,
      active: a.active ?? existing.active,
    },
  });
  await logAudit("product_attribute.update", `Updated extra detail "${updated.name}"`, getClientIp(req));
  return NextResponse.json(updated);
}

// ADMIN: delete an extra detail. Values saved on products stay in their JSON
// but are no longer shown anywhere (there's no attribute to label them).
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const { id } = await params;
  const existing = await prisma.productAttribute.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Extra detail not found." }, { status: 404 });

  await prisma.productAttribute.delete({ where: { id } });
  await logAudit("product_attribute.delete", `Deleted extra detail "${existing.name}"`, getClientIp(req));
  return NextResponse.json({ deleted: true });
}
