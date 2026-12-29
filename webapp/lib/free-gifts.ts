import { prisma } from "./db";
import { DEFAULT_FREE_GIFTS, giftForAmount, sortTiers, type FreeGiftSettings } from "./free-gift-rules";

const KEY = "free_gifts";

export async function getFreeGiftSettings(): Promise<FreeGiftSettings> {
  const row = await prisma.adminSetting.findUnique({ where: { key: KEY } });
  if (!row) return DEFAULT_FREE_GIFTS;
  try {
    const v = JSON.parse(row.value);
    return {
      enabled: v.enabled === true,
      sliderMaxInr: typeof v.sliderMaxInr === "number" && v.sliderMaxInr > 0 ? v.sliderMaxInr : DEFAULT_FREE_GIFTS.sliderMaxInr,
      tiers: Array.isArray(v.tiers) ? sortTiers(v.tiers) : [],
    };
  } catch {
    return DEFAULT_FREE_GIFTS;
  }
}

export async function setFreeGiftSettings(settings: FreeGiftSettings): Promise<FreeGiftSettings> {
  const clean = { ...settings, tiers: sortTiers(settings.tiers) };
  const value = JSON.stringify(clean);
  await prisma.adminSetting.upsert({ where: { key: KEY }, update: { value }, create: { key: KEY, value } });
  return clean;
}

/**
 * The gift to save on a new order: from the order value after discount,
 * before shipping, converted to rupees. Null when gifts are off or the
 * order is below every tier.
 */
export async function freeGiftForOrder(subtotalUsd: number, discountUsd: number, inrRate: number): Promise<string | null> {
  const settings = await getFreeGiftSettings();
  if (!settings.enabled) return null;
  const amountInr = (subtotalUsd - discountUsd) * inrRate;
  return giftForAmount(settings.tiers, amountInr).current?.gift ?? null;
}

/** For /api/config: the tiers shoppers see, with a photo where a product is linked. */
export async function publicFreeGifts(): Promise<{ minInr: number; gift: string; image: string | null }[]> {
  const settings = await getFreeGiftSettings();
  if (!settings.enabled || settings.tiers.length === 0) return [];
  const ids = settings.tiers.map((t) => t.productId).filter((id): id is string => !!id);
  const products = ids.length ? await prisma.product.findMany({ where: { id: { in: ids } }, select: { id: true, imageUrl: true } }) : [];
  const imageOf = new Map(products.map((p) => [p.id, p.imageUrl || null] as const));
  return settings.tiers.map((t) => ({ minInr: t.minInr, gift: t.gift, image: t.productId ? imageOf.get(t.productId) ?? null : null }));
}
