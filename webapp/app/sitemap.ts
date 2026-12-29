import type { MetadataRoute } from "next";
import { prisma } from "@/lib/db";
import { absoluteUrl, productPath } from "@/lib/seo";
import { getProductTypes } from "@/lib/catalogue-options";
import { LIFE_PATH_GUIDES, lifePathPath } from "@/lib/guides/life-path";
import { CRYSTAL_GUIDES, crystalPath } from "@/lib/guides/crystals";
import { RUDRAKSHA_PATH } from "@/lib/guides/rudraksha";

// Built from the live catalogue on each request (not at build time), so a
// product added or hidden in the admin panel shows up without a redeploy.
export const dynamic = "force-dynamic";

const STATIC_PAGES: { path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] }[] = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/shop", priority: 0.9, changeFrequency: "daily" },
  { path: "/numerology", priority: 0.7, changeFrequency: "monthly" },
  { path: "/booking", priority: 0.7, changeFrequency: "monthly" },
  { path: "/about", priority: 0.5, changeFrequency: "yearly" },
  { path: "/faq", priority: 0.6, changeFrequency: "monthly" },
  { path: "/contact", priority: 0.5, changeFrequency: "yearly" },
  { path: "/returns", priority: 0.3, changeFrequency: "yearly" },
  { path: "/shipping", priority: 0.3, changeFrequency: "yearly" },
  { path: "/privacy", priority: 0.2, changeFrequency: "yearly" },
  { path: "/terms", priority: 0.2, changeFrequency: "yearly" },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories, allTypes] = await Promise.all([
    prisma.product.findMany({ where: { active: true }, select: { id: true, updatedAt: true, productType: true }, orderBy: { sortOrder: "asc" } }),
    prisma.category.findMany({ where: { active: true }, select: { slug: true }, orderBy: { sortOrder: "asc" } }),
    getProductTypes(),
  ]);

  const types = new Set(products.map((p) => p.productType));

  return [
    ...STATIC_PAGES.map((p) => ({
      url: absoluteUrl(p.path),
      changeFrequency: p.changeFrequency,
      priority: p.priority,
    })),
    ...allTypes.filter((t) => types.has(t.slug)).map((t) => ({
      url: absoluteUrl(`/shop?type=${t.slug}`),
      changeFrequency: "weekly" as const,
      priority: 0.85,
    })),
    ...categories.map((c) => ({
      url: absoluteUrl(`/shop?cat=${encodeURIComponent(c.slug)}`),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    { url: absoluteUrl("/guides"), changeFrequency: "monthly" as const, priority: 0.7 },
    ...LIFE_PATH_GUIDES.map((g) => ({ url: absoluteUrl(lifePathPath(g.number)), changeFrequency: "monthly" as const, priority: 0.7 })),
    ...CRYSTAL_GUIDES.map((c) => ({ url: absoluteUrl(crystalPath(c.slug)), changeFrequency: "monthly" as const, priority: 0.7 })),
    { url: absoluteUrl(RUDRAKSHA_PATH), changeFrequency: "monthly" as const, priority: 0.7 },
    ...products.map((p) => ({
      url: absoluteUrl(productPath(p.id)),
      lastModified: p.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
