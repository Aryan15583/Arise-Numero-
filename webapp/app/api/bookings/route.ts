import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { serializeBooking } from "@/lib/serialize";
import { sendEmail, bookingConfirmationEmail, bookingAlertEmail } from "@/lib/email";
import { sendCustomerEmail } from "@/lib/customer-email";
import { getSiteUrl } from "@/lib/seo";
import { sendWhatsAppBookingAlert } from "@/lib/whatsapp";
import { bookingCreateSchema, formatZodError } from "@/lib/validation";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { getReadingPlans } from "@/lib/reading-plans";
import { ageFromDob, ADULT_AGE } from "@/lib/age";
import { getSiteConfig } from "@/lib/site-config";

// PUBLIC: submit a numerology reading booking.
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
      status: "new",
    },
  });

  const { subject, html } = bookingConfirmationEmail(booking);
  // Replies ("my number is wrong") go to the support address in Admin → Settings.
  const config = await getSiteConfig();
  await sendCustomerEmail({ to: booking.clientEmail, subject, html });

  // Alert the owner (Admin → Settings → Booking alerts; empty address = the
  // Support Email), plus ADMIN_NOTIFY_EMAIL if that is set in Vercel.
  if (config.bookingAlertsEnabled) {
    const alert = bookingAlertEmail(booking, {
      inrRate: config.exchangeRates.INR,
      adminUrl: `${getSiteUrl()}/admin/bookings`,
    });
    const to = new Set(
      [config.bookingAlertEmail || config.supportEmail, process.env.ADMIN_NOTIFY_EMAIL]
        .map((a) => a?.trim().toLowerCase())
        .filter((a): a is string => !!a)
    );
    for (const addr of to) await sendEmail({ to: addr, ...alert, replyTo: booking.clientEmail });
  }

  // WhatsApp copy (Admin → Settings → New booking alerts). Failures are
  // logged and never affect the booking.
  if (config.whatsappAlertsEnabled && config.whatsappAlertNumber) {
    await sendWhatsAppBookingAlert(config.whatsappAlertNumber, {
      plan: booking.packageSelected || "Reading",
      price: booking.packagePriceUsd != null ? `₹${Math.round(booking.packagePriceUsd * config.exchangeRates.INR).toLocaleString("en-IN")}` : "-",
      name: [booking.firstName, booking.lastName].filter(Boolean).join(" ") || booking.birthName,
      phone: booking.clientPhone || "no number given",
    });
  }

  return NextResponse.json(serializeBooking(booking), { status: 201 });
}
