// Razorpay Standard Checkout — UPI (Google Pay, PhonePe, Paytm…), cards,
// netbanking and wallets in Razorpay's own payment window, charged in INR.
// Runs alongside Cashfree and PayPal; inert until RAZORPAY_KEY_ID and
// RAZORPAY_KEY_SECRET are set. Test keys (rzp_test_…) work without KYC.
//
// Payment is never taken on the browser's word: the server asks Razorpay
// for the order's payments (capturing an authorised one if the account
// isn't on auto-capture) before an order is marked paid.
//
// Docs: https://razorpay.com/docs/api/orders/ and /docs/webhooks/

import crypto from "node:crypto";

// RAZORPAY_API_BASE exists only so the integration can be tested locally
// against a mock server; leave it unset in production.
const API_BASE = process.env.RAZORPAY_API_BASE || "https://api.razorpay.com/v1";

export function isRazorpayConfigured(): boolean {
  return !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

/** "test" for rzp_test_ keys, else "live" — shown in Admin → Settings. */
export function razorpayMode(): "test" | "live" {
  return process.env.RAZORPAY_KEY_ID?.startsWith("rzp_test_") ? "test" : "live";
}

async function api<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  if (!isRazorpayConfigured()) throw new Error("Razorpay is not configured on this server.");
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
  const resp = await fetch(`${API_BASE}${path}`, {
    method: init?.method || "GET",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
    body: init?.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    console.error(`Razorpay ${init?.method || "GET"} ${path} failed:`, data?.error || data);
    throw new Error(data?.error?.description || "Razorpay request failed.");
  }
  return data as T;
}

/** Creates a Razorpay order for `amountInr` rupees. Returns Razorpay's order id (order_…). */
export async function createRazorpayOrder(params: { orderId: string; amountInr: number }): Promise<{ id: string; amount: number; currency: string }> {
  const order = await api<{ id: string; amount: number; currency: string }>("/orders", {
    method: "POST",
    body: {
      amount: Math.round(params.amountInr * 100), // paise
      currency: "INR",
      receipt: params.orderId.slice(0, 40),
      notes: { orderId: params.orderId },
    },
  });
  return { id: order.id, amount: order.amount, currency: order.currency };
}

type RazorpayPayment = { id: string; status: string; amount: number; currency: string };

/**
 * Whether a Razorpay order has been paid in full. A payment that is only
 * "authorized" (accounts without auto-capture) is captured here first.
 */
export async function isRazorpayOrderPaid(razorpayOrderId: string): Promise<{ paid: boolean; paymentId?: string }> {
  const order = await api<{ amount: number; status: string }>(`/orders/${encodeURIComponent(razorpayOrderId)}`);
  const { items } = await api<{ items: RazorpayPayment[] }>(`/orders/${encodeURIComponent(razorpayOrderId)}/payments`);

  const captured = items.find((p) => p.status === "captured" && p.amount >= order.amount);
  if (captured) return { paid: true, paymentId: captured.id };

  const authorized = items.find((p) => p.status === "authorized" && p.amount >= order.amount);
  if (authorized) {
    const result = await api<RazorpayPayment>(`/payments/${encodeURIComponent(authorized.id)}/capture`, {
      method: "POST",
      body: { amount: authorized.amount, currency: authorized.currency },
    });
    if (result.status === "captured") return { paid: true, paymentId: result.id };
  }
  return { paid: false };
}

/** Checks the X-Razorpay-Signature header against the exact raw body. */
export function verifyRazorpayWebhookSignature(rawBody: string, signature: string): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}
