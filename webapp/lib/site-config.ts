import { prisma } from "./db";

// Site-wide operational settings, editable from Admin → Settings without a
// redeploy. Stored as one JSON blob in admin_settings (key = "site_config")
// so adding a new field later is a one-line change here, not a migration.
export type SiteConfig = {
  storeName: string;
  supportEmail: string;
  standardShippingUsd: number;
  expressShippingUsd: number;
  freeShippingThresholdUsd: number;
  exchangeRates: { USD: number; INR: number; EUR: number; GBP: number; AUD: number };
  // Shown only to customers who choose bank transfer (in their confirmation
  // email and on the order-confirmed screen) — never exposed by /api/config.
  bankTransferInstructions: string;
  // Optional site-wide banner above the header (empty = hidden), e.g. a sale.
  announcementText: string;
  announcementLink: string; // "/shop" or "https://…" — empty for no link
  // Which payment methods checkout offers (Admin → Settings). An online
  // gateway also needs its keys set in Vercel before it can be shown.
  paymentMethods: PaymentMethodSwitches;
  // New-booking alert email to the owner (Admin → Settings). Empty address =
  // the Support Email.
  bookingAlertsEnabled: boolean;
  bookingAlertEmail: string;
  // WhatsApp copy of the booking alert (needs WHATSAPP_* keys in Vercel).
  whatsappAlertsEnabled: boolean;
  whatsappAlertNumber: string; // with country code, e.g. "+91 98765 43210"
  // Hidden copy (BCC) of customer order/booking emails. Empty = Support Email.
  bccCustomerEmails: boolean;
  bccEmail: string;
};

export const PAYMENT_METHOD_IDS = ["cod", "razorpay", "cashfree", "paypal", "bank_transfer"] as const;
export type PaymentMethodId = (typeof PAYMENT_METHOD_IDS)[number];
export type PaymentMethodSwitches = Record<PaymentMethodId, boolean>;

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  storeName: "Arise Numero",
  supportEmail: "arisenumero@gmail.com",
  standardShippingUsd: 5.99,
  expressShippingUsd: 14.99,
  freeShippingThresholdUsd: 50,
  exchangeRates: { USD: 1, INR: 83.5, EUR: 0.92, GBP: 0.79, AUD: 1.53 },
  bankTransferInstructions: "",
  announcementText: "",
  announcementLink: "",
  paymentMethods: { cod: true, razorpay: true, cashfree: false, paypal: false, bank_transfer: false },
  bookingAlertsEnabled: true,
  bookingAlertEmail: "",
  whatsappAlertsEnabled: false,
  whatsappAlertNumber: "",
  bccCustomerEmails: true,
  bccEmail: "",
};

const SITE_CONFIG_KEY = "site_config";

export async function getSiteConfig(): Promise<SiteConfig> {
  const row = await prisma.adminSetting.findUnique({ where: { key: SITE_CONFIG_KEY } });
  if (!row) return DEFAULT_SITE_CONFIG;
  try {
    const stored = JSON.parse(row.value);
    return {
      ...DEFAULT_SITE_CONFIG,
      ...stored,
      paymentMethods: { ...DEFAULT_SITE_CONFIG.paymentMethods, ...stored.paymentMethods },
    };
  } catch {
    return DEFAULT_SITE_CONFIG;
  }
}

type PartialSiteConfig = Partial<Omit<SiteConfig, "exchangeRates" | "paymentMethods">> & {
  exchangeRates?: Partial<SiteConfig["exchangeRates"]>;
  paymentMethods?: Partial<PaymentMethodSwitches>;
};

export async function setSiteConfig(partial: PartialSiteConfig): Promise<SiteConfig> {
  const current = await getSiteConfig();
  const next: SiteConfig = {
    ...current,
    ...partial,
    exchangeRates: { ...current.exchangeRates, ...partial.exchangeRates },
    paymentMethods: { ...current.paymentMethods, ...partial.paymentMethods },
  };
  await prisma.adminSetting.upsert({
    where: { key: SITE_CONFIG_KEY },
    update: { value: JSON.stringify(next) },
    create: { key: SITE_CONFIG_KEY, value: JSON.stringify(next) },
  });
  return next;
}

/**
 * Whether checkout may use a payment method: switched on in Admin → Settings
 * and, for an online gateway, its keys are set. The server checks this when
 * an order is placed, so a hidden method can't be used by calling the API.
 */
export function isPaymentMethodOn(config: SiteConfig, method: PaymentMethodId, gatewayConfigured = true): boolean {
  return config.paymentMethods[method] === true && gatewayConfigured;
}
