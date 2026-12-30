import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isRazorpayOrderPaid } from "@/lib/razorpay";
import { finalizeBookingAsPaid } from "@/lib/booking-payment";
import { getClientIp, rateLimit } from "@/lib/rate-limit";

// PUBLIC: called by Book a Reading after Razorpay's window reports a payment.
// Never trusts the browser — asks Razorpay directly before the booking counts
// as paid. The Razorpay webhook covers a closed tab. Answers only the payment
// status, nothing about the customer.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!rateLimit(getClientIp(req), "booking-payment-status", 30, 60_000)) {
    return NextResponse.json({ error: "Too many requests. Please try again shortly." }, { status: 429 });
  }
  const { id } = await params;
  const booking = await prisma.booking.findUnique({ where: { id } });
  if (!booking || !booking.paymentReference) return NextResponse.json({ error: "Booking not found." }, { status: 404 });

  if (booking.paymentStatus === "paid") {
    return NextResponse.json({ paymentStatus: "paid", amountPaidInr: booking.amountPaidInr });
  }

  try {
    const { paid, paymentId, amountInr } = await isRazorpayOrderPaid(booking.paymentReference);
    if (!paid) return NextResponse.json({ paymentStatus: booking.paymentStatus });
    await finalizeBookingAsPaid(booking.id, paymentId, amountInr ?? 0);
    const fresh = await prisma.booking.findUniqueOrThrow({ where: { id } });
    return NextResponse.json({ paymentStatus: "paid", amountPaidInr: fresh.amountPaidInr });
  } catch (err) {
    console.error("Booking payment check failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Could not check the payment just now." }, { status: 502 });
  }
}
