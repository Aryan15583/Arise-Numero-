// Free gifts by order value — the rules shared by the server (which decides
// the gift saved on an order) and the browser (cart / checkout messages).
// Amounts are in rupees: the order value after any coupon, before shipping.

export type FreeGiftTier = {
  id: string;
  minInr: number; // orders of at least this value get the gift
  gift: string; // what the customer gets, e.g. "Crystal plate"
  productId: string | null; // optional: a product to show the gift's photo
};

export type FreeGiftSettings = {
  enabled: boolean;
  sliderMaxInr: number; // the right-hand end of the admin slider
  tiers: FreeGiftTier[];
};

export const DEFAULT_FREE_GIFTS: FreeGiftSettings = { enabled: false, sliderMaxInr: 5000, tiers: [] };

/** Tiers from the lowest order value up. */
export function sortTiers<T extends { minInr: number }>(tiers: T[]): T[] {
  return [...tiers].sort((a, b) => a.minInr - b.minInr);
}

/**
 * The gift an order of `amountInr` earns (the highest tier it reaches) and
 * the next tier up, if any. Nothing for an empty order.
 */
export function giftForAmount<T extends { minInr: number }>(tiers: T[], amountInr: number): { current: T | null; next: T | null } {
  if (!(amountInr > 0)) return { current: null, next: sortTiers(tiers)[0] ?? null };
  let current: T | null = null;
  let next: T | null = null;
  for (const t of sortTiers(tiers)) {
    if (t.minInr <= amountInr) current = t;
    else {
      next = t;
      break;
    }
  }
  return { current, next };
}
