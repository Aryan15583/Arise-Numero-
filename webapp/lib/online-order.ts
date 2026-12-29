import { prisma } from "./db";
import { getSiteConfig } from "./site-config";
import { checkCoupon } from "./coupons";
import { recordOrderEvent } from "./order-events";
import type { ResolvedCartLine } from "./types";
import { freeGiftForOrder } from "./free-gifts";
import type { Order } from "@prisma/client";

// Shared by the card/UPI gateways (Cashfree, Razorpay): checks the cart
// against the database, prices it server-side (never trusting the browser's
// totals) and saves a "pending" order before the payment window opens.

function computeTotals(items: ResolvedCartLine[], discountPercent: number, shippingMethod: string, config: { standardShippingUsd: number; expressShippingUsd: number; freeShippingThresholdUsd: number }) {
  const subtotal = items.reduce((sum, i) => sum + i.priceUsd * i.qty, 0);
  const discount = +(subtotal * (discountPercent / 100)).toFixed(2);
  const afterDiscount = subtotal - discount;
  let shipping = shippingMethod === "express" ? config.expressShippingUsd : config.standardShippingUsd;
  if (afterDiscount === 0) shipping = 0;
  else if (shippingMethod !== "express" && afterDiscount >= config.freeShippingThresholdUsd) shipping = 0;
  const total = +(afterDiscount + shipping).toFixed(2);
  return { subtotal: +subtotal.toFixed(2), discount, shipping, total };
}

export type OnlineOrderInput = {
  items: { id: string; qty: number }[];
  couponCode?: string | null;
  shippingMethod?: "standard" | "express";
  customer: { name: string; email: string; phone: string };
  shipping?: Record<string, unknown>;
};

export type PreparedOrder =
  | { ok: true; order: Order; totalUsd: number; totalInr: number }
  | { ok: false; error: string; status: number };

export async function createPendingOnlineOrder(input: OnlineOrderInput, paymentMethod: string): Promise<PreparedOrder> {
  const { items, couponCode, shippingMethod, customer, shipping } = input;

  const resolved: ResolvedCartLine[] = [];
  for (const line of items) {
    const product = await prisma.product.findUnique({ where: { id: line.id } });
    if (!product || !product.active) return { ok: false, error: `Product "${line.id}" is not available.`, status: 400 };
    if (product.priceUsd <= 0) {
      return { ok: false, error: `"${product.name}" is price on request — please contact us to order it.`, status: 400 };
    }
    if (product.stock < line.qty) return { ok: false, error: `Only ${product.stock} left in stock for "${product.name}".`, status: 409 };
    resolved.push({ id: product.id, name: product.name, priceUsd: product.priceUsd, qty: line.qty, imageUrl: product.imageUrl });
  }

  let discountPercent = 0;
  let appliedCouponCode: string | null = null;
  if (couponCode) {
    const coupon = await prisma.coupon.findUnique({ where: { code: couponCode.trim().toUpperCase() } });
    const rawSubtotal = resolved.reduce((sum, i) => sum + i.priceUsd * i.qty, 0);
    const check = checkCoupon(coupon, rawSubtotal);
    if (!coupon || !check.ok) return { ok: false, error: check.ok ? "Invalid coupon code." : check.message, status: 400 };
    discountPercent = coupon.discountPercent;
    appliedCouponCode = coupon.code;
  }

  const config = await getSiteConfig();
  const { subtotal, discount, shipping: shippingCost, total } = computeTotals(resolved, discountPercent, shippingMethod || "standard", config);
  if (total <= 0) return { ok: false, error: "Order total must be greater than zero.", status: 400 };

  const totalInr = +(total * config.exchangeRates.INR).toFixed(2);

  const order = await prisma.order.create({
    data: {
      customerName: customer.name,
      customerEmail: customer.email,
      customerPhone: customer.phone,
      shippingAddress: JSON.stringify(shipping || {}),
      items: JSON.stringify(resolved),
      subtotalUsd: subtotal,
      discountUsd: discount,
      couponCode: appliedCouponCode,
      shippingUsd: shippingCost,
      totalUsd: total,
      status: "pending",
      paymentMethod,
      freeGift: await freeGiftForOrder(subtotal, discount, config.exchangeRates.INR),
    },
  });
  await recordOrderEvent(order.id, "pending", "Awaiting payment");

  return { ok: true, order, totalUsd: total, totalInr };
}
