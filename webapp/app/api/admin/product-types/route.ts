import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/require-admin";
import { adminProductTypeCreateSchema, formatZodError } from "@/lib/validation";
import { getClientIp } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";

// ADMIN: list all product types (including hidden), with how many products use each.
export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const [rows, counts] = await Promise.all([
    prisma.productType.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.product.groupBy({ by: ["productType"], _count: { _all: true } }),
  ]);
  const used = new Map(counts.map((c) => [c.productType, c._count._all]));
  return NextResponse.json(rows.map((t) => ({ ...t, productCount: used.get(t.slug) ?? 0 })));
}

// ADMIN: create a product type.
export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const body = await req.json().catch(() => ({}));
  const parsed = adminProductTypeCreateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  const t = parsed.data;

  if (await prisma.productType.findUnique({ where: { slug: t.slug } })) {
    return NextResponse.json({ error: "A type with this slug already exists." }, { status: 409 });
  }
  const maxSort = await prisma.productType.aggregate({ _max: { sortOrder: true } });

  const created = await prisma.productType.create({
    data: {
      slug: t.slug,
      name: t.name,
      singular: t.singular,
      description: t.description || null,
      beaded: !!t.beaded,
      sortOrder: t.sortOrder ?? (maxSort._max.sortOrder ?? -1) + 1,
      active: t.active !== false,
    },
  });
  await logAudit("product_type.create", `Created product type "${created.name}" (${created.slug})`, getClientIp(req));
  return NextResponse.json(created, { status: 201 });
}
