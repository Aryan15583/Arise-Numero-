import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createRazorpayOrder, isRazorpayConfigured, razorpayKeyId } from "@/lib/razorpay";
import { razorpayCreateOrderSchema, formatZodError } from "@/lib/validation";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { recordOrderEvent } from "@/lib/order-events";
import { createPendingOnlineOrder } from "@/lib/online-order";
import { getSiteConfig, isPaymentMethodOn } from "@/lib/site-config";

// PUBLIC: price the cart, save a pending order and open a Razorpay order for
// it. The browser then shows Razorpay's payment window (UPI / GPay / cards…).
export async function POST(req: NextRequest) {
  if (!isRazorpayConfigured()) {
    return NextResponse.json({ error: "Razorpay is not configured on this server yet." }, { status: 503 });
  }
  if (!isPaymentMethodOn(await getSiteConfig(), "razorpay")) {
    return NextResponse.json({ error: "This payment method isn't available right now. Please choose another one." }, { status: 403 });
  }

  const ip = getClientIp(req);
  if (!rateLimit(ip, "razorpay-create-order", 10, 60_000)) {
    return NextResponse.json({ error: "Too many requests. Please try again shortly." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = razorpayCreateOrderSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });

  const prepared = await createPendingOnlineOrder(parsed.data, "razorpay");
  if (!prepared.ok) return NextResponse.json({ error: prepared.error }, { status: prepared.status });
  const { order, totalInr } = prepared;

  try {
    const rzp = await createRazorpayOrder({ orderId: order.id, amountInr: totalInr });
    await prisma.order.update({ where: { id: order.id }, data: { paymentReference: rzp.id } });
    const { storeName } = await getSiteConfig();
    const { customer } = parsed.data;
    return NextResponse.json({
      orderId: order.id,
      keyId: razorpayKeyId(), // public key id, meant for the browser
      razorpayOrderId: rzp.id,
      amount: rzp.amount,
      currency: rzp.currency,
      storeName,
      prefill: { name: customer.name, email: customer.email, contact: customer.phone },
      totalInr,
    });
  } catch (err) {
    await prisma.order.update({ where: { id: order.id }, data: { status: "failed" } });
    await recordOrderEvent(order.id, "failed", "Could not start payment");
    // Key problems are for the shop owner (and the server log), not the shopper.
    const raw = err instanceof Error ? err.message : "";
    const message = raw.startsWith("Razorpay rejected the API keys")
      ? "Online payment is temporarily unavailable. Please choose another payment method or try again later."
      : raw || "Could not start Razorpay checkout.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
