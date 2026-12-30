import type { Booking } from "@prisma/client";
import { prisma } from "./db";
import { sendEmail, bookingConfirmationEmail, bookingAlertEmail } from "./email";
import { sendCustomerEmail } from "./customer-email";
import { getSiteUrl } from "./seo";
import { sendWhatsAppBookingAlert } from "./whatsapp";
import { getSiteConfig, isPaymentMethodOn, type SiteConfig } from "./site-config";
import { isRazorpayConfigured } from "./razorpay";

// Paying for a reading booking online. When Razorpay is on (Admin → Settings
// → Payment Methods, with its keys in Vercel), "Confirm Booking" saves the
// booking as awaiting payment and opens Razorpay for the plan's price in ₹.
// The booking only counts — and the emails and WhatsApp alert go out — once
// our server has confirmed the payment with Razorpay (finalizeBookingAsPaid).
// With Razorpay off, bookings are saved and confirmed straight away, unpaid.

export function bookingPaymentRequired(config: SiteConfig): boolean {
  return isRazorpayConfigured() && isPaymentMethodOn(config, "razorpay");
}

/** The plan's price in rupees, as charged (₹999 typed in Admin stays ₹999). */
export function planAmountInr(priceUsd: number, inrRate: number): number {
  return Math.round(priceUsd * inrRate * 100) / 100;
}

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

/**
 * Marks a booking paid exactly once (the browser's check and Razorpay's
 * webhook can both arrive, even at the same moment), then sends the
 * confirmation, the owner's alert and the WhatsApp message.
 */
export async function finalizeBookingAsPaid(bookingId: string, paymentId: string | undefined, amountInr: number): Promise<void> {
  const claimed = await prisma.booking.updateMany({
    where: { id: bookingId, paymentStatus: { not: "paid" } },
    data: {
      paymentStatus: "paid",
      status: "new",
      paymentId: paymentId || null,
      amountPaidInr: amountInr,
      paidAt: new Date(),
    },
  });
  if (claimed.count === 0) return; // already done by the other call
  const booking = await prisma.booking.findUniqueOrThrow({ where: { id: bookingId } });
  await sendBookingNotifications(booking);
}

/** The customer's confirmation, the owner's email alert and the WhatsApp alert. */
export async function sendBookingNotifications(booking: Booking): Promise<void> {
  const config = await getSiteConfig();
  const { subject, html } = bookingConfirmationEmail(booking);
  await sendCustomerEmail({ to: booking.clientEmail, subject, html });

  // Owner's alert (Admin → Settings → New booking alerts; empty address =
  // the Support Email), plus ADMIN_NOTIFY_EMAIL if that is set in Vercel.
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

  // WhatsApp copy. Failures are logged and never affect the booking.
  if (config.whatsappAlertsEnabled && config.whatsappAlertNumber) {
    const amount =
      booking.amountPaidInr != null
        ? `${formatInr(booking.amountPaidInr)} paid`
        : booking.packagePriceUsd != null
          ? `${formatInr(Math.round(booking.packagePriceUsd * config.exchangeRates.INR))}, not paid online`
          : "-";
    await sendWhatsAppBookingAlert(config.whatsappAlertNumber, {
      plan: booking.packageSelected || "Reading",
      price: amount,
      name: [booking.firstName, booking.lastName].filter(Boolean).join(" ") || booking.birthName,
      phone: booking.clientPhone || "no number given",
    });
  }
}
