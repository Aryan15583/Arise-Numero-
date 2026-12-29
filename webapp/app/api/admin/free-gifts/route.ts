import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/require-admin";
import { adminFreeGiftsSchema, formatZodError } from "@/lib/validation";
import { getClientIp } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";
import { getFreeGiftSettings, setFreeGiftSettings } from "@/lib/free-gifts";

// ADMIN: free gifts by order value.
export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  return NextResponse.json(await getFreeGiftSettings());
}

export async function PUT(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const body = await req.json().catch(() => ({}));
  const parsed = adminFreeGiftsSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });

  const saved = await setFreeGiftSettings(parsed.data);
  const summary = saved.tiers.map((t) => `₹${t.minInr}: ${t.gift}`).join(", ") || "no tiers";
  await logAudit("free_gifts.update", `Free gifts ${saved.enabled ? "on" : "off"} — ${summary}`, getClientIp(req));
  return NextResponse.json(saved);
}
