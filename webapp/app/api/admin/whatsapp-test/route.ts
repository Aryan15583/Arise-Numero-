import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/require-admin";
import { getClientIp } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";
import { normalizeWhatsAppNumber, sendWhatsAppBookingAlert } from "@/lib/whatsapp";

// ADMIN: send the booking-alert template with sample details, so the owner
// can check the WhatsApp setup without making a booking.
export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const body = (await req.json().catch(() => null)) as { number?: unknown } | null;
  const number = typeof body?.number === "string" ? normalizeWhatsAppNumber(body.number) : null;
  if (!number) {
    return NextResponse.json({ error: "Enter your WhatsApp number with the country code, e.g. +91 98765 43210." }, { status: 400 });
  }

  const result = await sendWhatsAppBookingAlert(number, {
    plan: "Test booking",
    price: "₹0",
    name: "Test Customer",
    phone: "+91 00000 00000",
  });
  await logAudit("whatsapp.test", result.ok ? `Test sent to …${number.slice(-4)}` : `Test failed: ${result.error.slice(0, 160)}`, getClientIp(req));
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 502 });
  return NextResponse.json({ ok: true });
}
