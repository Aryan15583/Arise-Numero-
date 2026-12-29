import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/require-admin";
import { getSiteConfig, setSiteConfig } from "@/lib/site-config";
import { adminSiteConfigSchema, formatZodError } from "@/lib/validation";
import { getClientIp } from "@/lib/rate-limit";
import { isRazorpayConfigured, razorpayMode } from "@/lib/razorpay";
import { isCashfreeConfigured } from "@/lib/cashfree";
import { logAudit } from "@/lib/audit";
import { isWhatsAppConfigured } from "@/lib/whatsapp";

// ADMIN: view/edit store-wide settings (shipping rates, free-shipping
// threshold, currency exchange rates, store name/support email) without a
// redeploy — these used to be hardcoded constants in the frontend.
export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const config = await getSiteConfig();
  return NextResponse.json({ ...config, gateways: gatewayStatus() });
}

export async function PUT(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const body = await req.json().catch(() => ({}));
  const parsed = adminSiteConfigSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  }

  const updated = await setSiteConfig(parsed.data);
  await logAudit("settings.update", `Changed: ${Object.keys(parsed.data).join(", ")}`, getClientIp(req));
  return NextResponse.json({ ...updated, gateways: gatewayStatus() });
}

// Whether each online gateway's keys are set in Vercel (read-only here).
function gatewayStatus() {
  return {
    razorpay: isRazorpayConfigured() ? razorpayMode() : null,
    cashfree: isCashfreeConfigured() ? (process.env.CASHFREE_MODE === "production" ? "production" : "sandbox") : null,
    paypal: process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_SECRET ? "configured" : null,
    whatsapp: isWhatsAppConfigured() ? "configured" : null,
  };
}
