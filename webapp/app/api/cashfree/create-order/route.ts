import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createCashfreeOrder, isCashfreeConfigured } from "@/lib/cashfree";
import { cashfreeCreateOrderSchema, formatZodError } from "@/lib/validation";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { recordOrderEvent } from "@/lib/order-events";
import { getSiteConfig, isPaymentMethodOn } from "@/lib/site-config";
import { createPendingOnlineOrder } from "@/lib/online-order";

// PUBLIC: start a Cashfree payment session (UPI / GPay / Mastercard / Visa /
// netbanking / wallets — all through Cashfree's hosted checkout).
export async function POST(req: NextRequest) {
  if (!isCashfreeConfigured()) {
    return NextResponse.json({ error: "Cashfree is not configured on this server yet." }, { status: 503 });
  }
  if (!isPaymentMethodOn(await getSiteConfig(), "cashfree")) {
    return NextResponse.json({ error: "This payment method isn't available right now. Please choose another one." }, { status: 403 });
  }

  const ip = getClientIp(req);
  if (!rateLimit(ip, "cashfree-create-order", 10, 60_000)) {
    return NextResponse.json({ error: "Too many requests. Please try again shortly." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = cashfreeCreateOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  }
  const { customer } = parsed.data;

  const prepared = await createPendingOnlineOrder(parsed.data, "cashfree");
  if (!prepared.ok) return NextResponse.json({ error: prepared.error }, { status: prepared.status });
  const { order, totalUsd: total, totalInr } = prepared;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin;

  try {
    const cfOrder = await createCashfreeOrder({
      orderId: order.id,
      orderAmountUsd: total,
      amountInInr: totalInr,
      customerId: order.id,
      customerName: customer.name,
      customerEmail: customer.email,
      customerPhone: customer.phone,
      returnUrl: `${siteUrl}/checkout?cf_order_id=${order.id}`,
      notifyUrl: `${siteUrl}/api/cashfree/webhook`,
    });

    await prisma.order.update({ where: { id: order.id }, data: { paymentReference: cfOrder.orderId } });

    return NextResponse.json({ paymentSessionId: cfOrder.paymentSessionId, orderId: order.id, totalInr });
  } catch (err) {
    await prisma.order.update({ where: { id: order.id }, data: { status: "failed" } });
    await recordOrderEvent(order.id, "failed", "Could not start payment");
    const message = err instanceof Error ? err.message : "Could not start Cashfree checkout.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
