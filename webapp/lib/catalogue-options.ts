import { cache } from "react";
import { prisma } from "./db";
import type { ProductDetail, ProductTypeInfo } from "./product-types";
export { parseAttributeValues } from "./product-types";

// Server-side loaders for the product options managed in Admin → Product
// Options: types, extra details (attributes) and the bead size / badge lists.
// cache() makes repeated calls within one request a single query.

export const getProductTypes = cache(async (includeHidden = false): Promise<ProductTypeInfo[]> => {
  const rows = await prisma.productType.findMany({
    where: includeHidden ? undefined : { active: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  return rows.map((t) => ({ slug: t.slug, name: t.name, singular: t.singular, description: t.description || "", beaded: t.beaded }));
});

export const getProductTypeBySlug = cache(async (slug: string | null | undefined): Promise<ProductTypeInfo | null> => {
  if (!slug) return null;
  return (await getProductTypes()).find((t) => t.slug === slug) ?? null;
});

export type AttributeInfo = { id: string; name: string; options: string[]; sortOrder: number; active: boolean };

export function parseStringList(json: string): string[] {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export const getProductAttributes = cache(async (includeHidden = false): Promise<AttributeInfo[]> => {
  const rows = await prisma.productAttribute.findMany({
    where: includeHidden ? undefined : { active: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return rows.map((a) => ({ id: a.id, name: a.name, options: parseStringList(a.options), sortOrder: a.sortOrder, active: a.active }));
});

/** A product's filled-in extra details, labelled and in the admin's order (hidden ones left out). */
export async function getProductDetails(values: Record<string, string>): Promise<ProductDetail[]> {
  const attrs = await getProductAttributes();
  return attrs.filter((a) => values[a.id]).map((a) => ({ label: a.name, value: values[a.id] }));
}

// Bead sizes and badges: short lists, stored as one JSON row in admin_settings.
export type OptionLists = { beadSizes: string[]; badges: string[] };
export const DEFAULT_OPTION_LISTS: OptionLists = {
  beadSizes: ["4mm", "6mm", "8mm", "10mm", "12mm"],
  badges: ["Bestseller", "New", "Sale", "Premium"],
};
const OPTION_LISTS_KEY = "product_option_lists";

export async function getOptionLists(): Promise<OptionLists> {
  const row = await prisma.adminSetting.findUnique({ where: { key: OPTION_LISTS_KEY } });
  if (!row) return DEFAULT_OPTION_LISTS;
  try {
    const v = JSON.parse(row.value);
    return {
      beadSizes: Array.isArray(v.beadSizes) ? v.beadSizes : DEFAULT_OPTION_LISTS.beadSizes,
      badges: Array.isArray(v.badges) ? v.badges : DEFAULT_OPTION_LISTS.badges,
    };
  } catch {
    return DEFAULT_OPTION_LISTS;
  }
}

export async function setOptionLists(lists: OptionLists): Promise<OptionLists> {
  const value = JSON.stringify(lists);
  await prisma.adminSetting.upsert({ where: { key: OPTION_LISTS_KEY }, update: { value }, create: { key: OPTION_LISTS_KEY, value } });
  return lists;
}

/** For saving a product: trims values and drops empty ones. */
export function cleanAttributeValues(values: Record<string, string>): string {
  const clean = Object.fromEntries(
    Object.entries(values).map(([k, v]) => [k, v.trim()] as const).filter(([, v]) => v !== "")
  );
  return JSON.stringify(clean);
}

/** True when the slug is a known product type (hidden ones count). */
export async function productTypeExists(slug: string): Promise<boolean> {
  return !!(await prisma.productType.findUnique({ where: { slug }, select: { slug: true } }));
}
