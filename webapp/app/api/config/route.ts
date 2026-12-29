import { NextResponse } from "next/server";
import { getSiteConfig } from "@/lib/site-config";
import { isCashfreeConfigured } from "@/lib/cashfree";
import { isRazorpayConfigured, razorpayMode } from "@/lib/razorpay";
import { publicFreeGifts } from "@/lib/free-gifts";
import { prisma } from "@/lib/db";
import { getProductTypes } from "@/lib/catalogue-options";

// PUBLIC, non-secret runtime config the frontend needs. Client IDs are
// meant to be public (they identify the app to the payment provider, they
// don't authenticate anything by themselves) — never put secret keys here.
export async function GET() {
  const [config, types, firstOfType, freeGifts] = await Promise.all([
    getSiteConfig(),
    getProductTypes(),
    // One product per type (the first in shop order) for its photo.
    prisma.product.findMany({
      where: { active: true },
      orderBy: { sortOrder: "asc" },
      distinct: ["productType"],
      select: { productType: true, imageUrl: true },
    }),
    publicFreeGifts(),
  ]);
  const photo = new Map(firstOfType.map((p) => [p.productType, p.imageUrl]));
  return NextResponse.json({
    paypalClientId: process.env.PAYPAL_CLIENT_ID || null,
    cashfreeEnabled: isCashfreeConfigured(),
    cashfreeMode: process.env.CASHFREE_MODE === "production" ? "production" : "sandbox",
    razorpayEnabled: isRazorpayConfigured(),
    razorpayMode: isRazorpayConfigured() ? razorpayMode() : null,
    storeName: config.storeName,
    standardShippingUsd: config.standardShippingUsd,
    expressShippingUsd: config.expressShippingUsd,
    freeShippingThresholdUsd: config.freeShippingThresholdUsd,
    exchangeRates: config.exchangeRates,
    announcementText: config.announcementText,
    announcementLink: config.announcementLink,
    freeGifts,
    productTypes: types.filter((t) => photo.has(t.slug)).map((t) => ({ slug: t.slug, name: t.name, image: photo.get(t.slug) || null })),
  });
}
