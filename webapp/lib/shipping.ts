// Delivery times and dispatch rules, shared by the Shipping & Delivery page,
// the Returns page, the product page's Shipping tab and checkout, so they
// never contradict each other. Shipping *charges* are not here: they come
// from Admin → Settings (getSiteConfig) and are the same for every country.

export const DISPATCH_TIME = "1–3 business days";
export const EXPRESS_TIME = "3–5 business days";

export type ShippingRegion = { id: string; name: string; time: string };

export const SHIPPING_REGIONS: ShippingRegion[] = [
  { id: "in", name: "India", time: "5–10 business days" },
  { id: "us-ca", name: "USA & Canada", time: "7–14 business days" },
  { id: "uk", name: "United Kingdom", time: "10–16 business days" },
  { id: "eu", name: "European Union", time: "10–18 business days" },
  { id: "au-nz", name: "Australia & New Zealand", time: "12–20 business days" },
  { id: "world", name: "Rest of the world", time: "14–25 business days" },
];

const EU = new Set(["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE"]);

/** The delivery-time region for an ISO country code (e.g. "IN", "US"). */
export function regionForCountry(code: string | null | undefined): ShippingRegion | null {
  if (!code) return null;
  const c = code.toUpperCase();
  const id =
    c === "IN" ? "in"
    : c === "US" || c === "CA" ? "us-ca"
    : c === "GB" || c === "UK" ? "uk"
    : EU.has(c) ? "eu"
    : c === "AU" || c === "NZ" ? "au-nz"
    : "world";
  return SHIPPING_REGIONS.find((r) => r.id === id) ?? null;
}

/** Server-side money text for a USD amount: "₹500.17 ($5.99)". */
export function inrAndUsd(usd: number, inrRate: number): string {
  const inr = Math.round(usd * inrRate * 100) / 100;
  const inrText = inr.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(inr) ? 0 : 2, maximumFractionDigits: 2 });
  const usdText = usd.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(usd) ? 0 : 2, maximumFractionDigits: 2 });
  return `₹${inrText} ($${usdText})`;
}
