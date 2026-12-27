import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/require-admin";
import { adminProductTypeUpdateSchema, formatZodError } from "@/lib/validation";
import { getClientIp } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";

// ADMIN: update a product type. The slug is fixed: it's in shop URLs and on every product.
export async function PUT(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const { slug } = await params;
  const existing = await prisma.productType.findUnique({ where: { slug } });
  if (!existing) return NextResponse.json({ error: "Type not found." }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const parsed = adminProductTypeUpdateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  const t = parsed.data;

  const updated = await prisma.productType.update({
    where: { slug },
    data: {
      name: t.name ?? existing.name,
      singular: t.singular ?? existing.singular,
      description: t.description !== undefined ? t.description || null : existing.description,
      beaded: t.beaded ?? existing.beaded,
      sortOrder: t.sortOrder ?? existing.sortOrder,
      active: t.active ?? existing.active,
    },
  });
  await logAudit("product_type.update", `Updated product type ${slug}`, getClientIp(req));
  return NextResponse.json(updated);
}

// ADMIN: delete a product type — only when no product uses it (hide it otherwise).
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const { slug } = await params;
  const existing = await prisma.productType.findUnique({ where: { slug } });
  if (!existing) return NextResponse.json({ error: "Type not found." }, { status: 404 });

  const inUse = await prisma.product.count({ where: { productType: slug } });
  if (inUse > 0) {
    return NextResponse.json(
      { error: `${inUse} product${inUse === 1 ? " uses" : "s use"} this type. Move them to another type first, or hide the type instead.` },
      { status: 409 }
    );
  }
  await prisma.productType.delete({ where: { slug } });
  await logAudit("product_type.delete", `Deleted product type ${slug}`, getClientIp(req));
  return NextResponse.json({ deleted: true });
}
