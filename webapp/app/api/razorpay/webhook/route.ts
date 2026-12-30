import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isRazorpayOrderPaid, verifyRazorpayWebhookSignature } from "@/lib/razorpay";
import { finalizeOrderAsPaid } from "@/lib/order-fulfillment";
import { finalizeBookingAsPaid } from "@/lib/booking-payment";

// Razorpay calls this when a payment is authorised/captured or an order is
// paid, independently of the buyer's browser (so it still works if they close
// the tab right after paying). Set it up in Razorpay Dashboard → Webhooks with
// the same secret as RAZORPAY_WEBHOOK_SECRET.
//
// The event only triggers a check: the order is marked paid after asking
// Razorpay's API directly, so a replayed or reordered event can't do harm
// (finalizeOrderAsPaid is idempotent too).
export async function POST(req: NextRequest) {
  if (!process.env.RAZORPAY_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Razorpay webhook secret is not configured." }, { status: 503 });
  }
  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature");
  if (!signature || !verifyRazorpayWebhookSignature(rawBody, signature)) {
    console.warn("Razorpay webhook: invalid or missing signature");
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  let event: { event?: string; payload?: { payment?: { entity?: { order_id?: string } }; order?: { entity?: { id?: string } } } };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ ok: true });
  }

  const relevant = ["payment.authorized", "payment.captured", "order.paid"];
  const razorpayOrderId = event.payload?.order?.entity?.id || event.payload?.payment?.entity?.order_id;
  if (!event.event || !relevant.includes(event.event) || !razorpayOrderId) {
    return NextResponse.json({ ok: true }); // acknowledge so Razorpay doesn't retry
  }

  const order = await prisma.order.findFirst({ where: { paymentReference: razorpayOrderId, paymentMethod: "razorpay" } });
  // Not a shop order? It may be a reading booking (Book a Reading).
  const booking = order ? null : await prisma.booking.findFirst({ where: { paymentReference: razorpayOrderId } });
  if (!order && !booking) return NextResponse.json({ ok: true });

  try {
    const { paid, paymentId, amountInr } = await isRazorpayOrderPaid(razorpayOrderId);
    if (paid && order) await finalizeOrderAsPaid(order.id);
    if (paid && booking) await finalizeBookingAsPaid(booking.id, paymentId, amountInr ?? 0);
  } catch (err) {
    console.error("Razorpay webhook: could not confirm payment", err);
    return NextResponse.json({ error: "Could not confirm payment." }, { status: 502 }); // Razorpay retries
  }
  return NextResponse.json({ ok: true });
}
