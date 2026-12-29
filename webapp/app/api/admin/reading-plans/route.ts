import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/require-admin";
import { adminReadingPlansSchema, formatZodError } from "@/lib/validation";
import { getClientIp } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";
import { getReadingPlans, setReadingPlans } from "@/lib/reading-plans";

// ADMIN: the numerology reading plans shown on Book a Reading.
export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  return NextResponse.json(await getReadingPlans(true));
}

export async function PUT(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const body = await req.json().catch(() => null);
  const parsed = adminReadingPlansSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });

  const saved = await setReadingPlans(parsed.data);
  const summary = saved.map((p) => `${p.name} $${p.price}${p.active ? "" : " (hidden)"}`).join(", ") || "none";
  await logAudit("reading_plans.update", `Reading plans: ${summary}`, getClientIp(req));
  return NextResponse.json(saved);
}
