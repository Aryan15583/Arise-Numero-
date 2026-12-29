// Client-side: the public /api/config payload, fetched once per page load and
// shared by every component that needs it (currency rates, shipping threshold,
// announcement bar…) instead of each one making its own request.
// A shop type for the phone menu (only types that have products on sale).
export type MenuProductType = { slug: string; name: string; image: string | null };
// A free-gift tier: orders worth at least minInr (after coupon, before shipping) get the gift.
export type PublicFreeGift = { minInr: number; gift: string; image: string | null };

export type PublicConfig = {
  codEnabled: boolean;
  bankTransferEnabled: boolean;
  paypalClientId: string | null;
  cashfreeEnabled: boolean;
  cashfreeMode: "sandbox" | "production";
  razorpayEnabled: boolean;
  razorpayMode: "test" | "live" | null;
  storeName: string;
  standardShippingUsd: number;
  expressShippingUsd: number;
  freeShippingThresholdUsd: number;
  exchangeRates: Record<string, number>;
  announcementText: string;
  announcementLink: string;
  productTypes: MenuProductType[];
  freeGifts: PublicFreeGift[];
};

let pending: Promise<PublicConfig | null> | null = null;

export function getPublicConfig(): Promise<PublicConfig | null> {
  if (!pending) {
    pending = fetch("/api/config")
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    // Don't cache a failure forever — let the next caller retry.
    pending.then((c) => {
      if (!c) pending = null;
    });
  }
  return pending;
}
