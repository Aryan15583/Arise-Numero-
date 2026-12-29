import { isCashfreeConfigured } from "./cashfree";
import { isRazorpayConfigured } from "./razorpay";
import { isPaymentMethodOn, type SiteConfig } from "./site-config";

// Which payment methods the shop offers right now, for wording on pages
// (home, FAQ, contact…) so they never promise a method checkout hides.
export type OfferedPayments = { upi: boolean; paypal: boolean; cod: boolean; bankTransfer: boolean };

export function offeredPayments(config: SiteConfig): OfferedPayments {
  return {
    upi: isPaymentMethodOn(config, "razorpay", isRazorpayConfigured()) || isPaymentMethodOn(config, "cashfree", isCashfreeConfigured()),
    paypal: isPaymentMethodOn(config, "paypal", !!process.env.PAYPAL_CLIENT_ID),
    cod: isPaymentMethodOn(config, "cod"),
    bankTransfer: isPaymentMethodOn(config, "bank_transfer"),
  };
}

/** e.g. "UPI (including Google Pay), cards, or Cash on Delivery". */
export function paymentMethodsText(p: OfferedPayments, style: "long" | "short" = "long"): string {
  const parts = [
    p.upi && (style === "long" ? "UPI (including Google Pay), cards (Visa, Mastercard, RuPay)" : "UPI, GPay, cards"),
    p.paypal && "PayPal",
    p.bankTransfer && "bank transfer",
    p.cod && (style === "long" ? "Cash on Delivery" : "cash on delivery"),
  ].filter((x): x is string => !!x);
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(", ")} ${style === "short" ? "&" : "or"} ${parts[parts.length - 1]}`;
}
