// What kind of item a product is. Separate from `category`, which is the
// stone (Amethyst, Lapis Lazuli…), so a shopper can browse "all Pendants" or
// "everything in Amethyst". Each type has its own landing page: /shop?type=<slug>.
//
// Types live in the database (product_types) and are managed from
// Admin → Product Options → Types. Server code loads them with
// getProductTypes() in lib/catalogue-options.ts and passes them down;
// this file holds only what client and server share.
export type ProductTypeInfo = {
  slug: string;
  name: string; // plural, used for headings and the filter
  singular: string;
  description: string;
  /** Strung items: show bead size on the product page and in the shop filter. */
  beaded: boolean;
};

export function findProductType(types: ProductTypeInfo[], slug: string | null | undefined): ProductTypeInfo | null {
  return slug ? types.find((t) => t.slug === slug) ?? null : null;
}

// The types the site launched with — used only as the phone menu's first
// paint before /api/config answers with the live list.
export const STARTER_TYPES: Pick<ProductTypeInfo, "slug" | "name">[] = [
  { slug: "bracelets", name: "Bracelets" },
  { slug: "pyramid-bracelets", name: "Pyramid Bracelets" },
  { slug: "pendants", name: "Pendants" },
  { slug: "rings", name: "Rings" },
  { slug: "pencils", name: "3 Inch Pencils" },
  { slug: "anklets", name: "Anklets" },
  { slug: "rudraksha", name: "Rudraksha" },
  { slug: "bowls-plates", name: "Bowls & Plates" },
  { slug: "certificates", name: "Certificates" },
];

// Extra details (Admin → Product Options → Extra details) as shown on a
// product page: label + value, in the admin's order.
export type ProductDetail = { label: string; value: string };

// products.attributes JSON → { attributeId: value }, dropping empty or malformed entries.
export function parseAttributeValues(json: string | null | undefined): Record<string, string> {
  try {
    const v = JSON.parse(json || "{}");
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    return Object.fromEntries(Object.entries(v).filter((e): e is [string, string] => typeof e[1] === "string" && e[1].trim() !== ""));
  } catch {
    return {};
  }
}
