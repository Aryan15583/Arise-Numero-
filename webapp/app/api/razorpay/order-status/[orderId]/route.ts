import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isRazorpayOrderPaid } from "@/lib/razorpay";
import { finalizeOrderAsPaid } from "@/lib/order-fulfillment";
import { serializeOrder } from "@/lib/serialize";
import { getClientIp, rateLimit } from "@/lib/rate-limit";

// PUBLIC: called by the checkout page after Razorpay's window reports a
// payment. Never trusts the browser — asks Razorpay directly whether the
// order is paid before marking it so. The webhook covers a closed tab.
export async function GET(req: NextRequest, { params }: { params: Promise<{ orderId: string }> }) {
  if (!rateLimit(getClientIp(req), "razorpay-order-status", 30, 60_000)) {
    return NextResponse.json({ error: "Too many requests. Please try again shortly." }, { status: 429 });
  }
  const { orderId } = await params;
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order || order.paymentMethod !== "razorpay") return NextResponse.json({ error: "Order not found." }, { status: 404 });

  if (["paid", "shipped", "completed"].includes(order.status) || !order.paymentReference) {
    return NextResponse.json(serializeOrder(order));
  }

  try {
    const { paid } = await isRazorpayOrderPaid(order.paymentReference);
    if (paid) {
      const updated = await finalizeOrderAsPaid(orderId);
      return NextResponse.json(updated);
    }
    return NextResponse.json(serializeOrder(order)); // not paid (yet)
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not verify payment status.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
