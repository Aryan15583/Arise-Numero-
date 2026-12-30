import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { serializeBooking } from "@/lib/serialize";
import { bookingPaymentRequired, planAmountInr, sendBookingNotifications } from "@/lib/booking-payment";
import { createRazorpayOrder, razorpayKeyId } from "@/lib/razorpay";
import { bookingCreateSchema, formatZodError } from "@/lib/validation";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { getReadingPlans } from "@/lib/reading-plans";
import { ageFromDob, ADULT_AGE } from "@/lib/age";
import { getSiteConfig } from "@/lib/site-config";

// PUBLIC: submit a numerology reading booking (and start its payment when
// Razorpay is on — see lib/booking-payment.ts).
export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!rateLimit(ip, "bookings-create", 5, 60_000)) {
    return NextResponse.json({ error: "Too many requests. Please try again shortly." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = bookingCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  }
  const b = parsed.data;

  // Children's data needs a parent's or guardian's consent (DPDP Act 2023).
  const age = ageFromDob(b.dateOfBirth);
  if (age === null) {
    return NextResponse.json({ error: "Please enter a valid date of birth." }, { status: 400 });
  }
  const minor = age < ADULT_AGE;
  if (minor && b.guardianConsent !== true) {
    return NextResponse.json(
      { error: "This reading is for someone under 18, so a parent or guardian must book it and give consent." },
      { status: 400 }
    );
  }
  // Name and price always come from the plans in Admin → Reading Plans.
  const plan = (await getReadingPlans()).find((p) => p.key === b.packageSelected);
  if (!plan) {
    return NextResponse.json({ error: "Please choose one of the reading plans on this page." }, { status: 400 });
  }
  if (plan.liveSession && !b.sessionDate) {
    return NextResponse.json({ error: "Please select a preferred session date for your live session." }, { status: 400 });
  }

  const config = await getSiteConfig();
  const payNow = bookingPaymentRequired(config);
  const amountInr = planAmountInr(plan.price, config.exchangeRates.INR);

  const booking = await prisma.booking.create({
    data: {
      firstName: b.firstName || null,
      lastName: b.lastName || null,
      clientEmail: b.clientEmail,
      clientPhone: b.clientPhone,
      birthName: b.birthName,
      dateOfBirth: b.dateOfBirth,
      packageSelected: plan.name,
      packagePriceUsd: plan.price,
      timezone: b.timezone || null,
      sessionDate: plan.liveSession ? b.sessionDate || null : null,
      readingFocus: Array.isArray(b.readingFocus) ? b.readingFocus.join(", ") : b.readingFocus || null,
      additionalNotes:
        [minor ? `[Under 18: booked with parent/guardian consent on ${new Date().toISOString().slice(0, 10)}]` : "", b.additionalNotes || ""]
          .filter(Boolean)
          .join("\n") || null,
      status: payNow ? "awaiting_payment" : "new",
      paymentStatus: payNow ? "pending" : "unpaid",
    },
  });

  if (!payNow) {
    // Online payment is off: the booking is confirmed now, to be paid later.
    await sendBookingNotifications(booking);
    return NextResponse.json(serializeBooking(booking), { status: 201 });
  }

  // Open a Razorpay order for the plan's price; the browser shows Razorpay's
  // payment window. Emails go out only once the payment is confirmed.
  try {
    const rzp = await createRazorpayOrder({ orderId: booking.id, amountInr });
    await prisma.booking.update({ where: { id: booking.id }, data: { paymentReference: rzp.id } });
    return NextResponse.json(
      {
        ...serializeBooking(booking),
        payment: {
          keyId: razorpayKeyId(), // public key id, meant for the browser
          razorpayOrderId: rzp.id,
          amount: rzp.amount,
          currency: rzp.currency,
          amountInr,
          storeName: config.storeName,
          description: plan.name,
          prefill: { name: [b.firstName, b.lastName].filter(Boolean).join(" "), email: b.clientEmail, contact: b.clientPhone },
        },
      },
      { status: 201 }
    );
  } catch (err) {
    // Nothing was charged; drop the half-made booking so it can be retried.
    await prisma.booking.delete({ where: { id: booking.id } }).catch(() => {});
    const raw = err instanceof Error ? err.message : "";
    console.error("Booking payment could not start:", raw);
    return NextResponse.json(
      { error: "Online payment is temporarily unavailable. Please try again in a few minutes or contact us." },
      { status: 502 }
    );
  }
}
