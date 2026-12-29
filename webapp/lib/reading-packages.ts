// The numerology reading plans: types, the starting plans and lookups that
// are safe to use in the browser. The live list is edited in Admin → Reading
// Plans and loaded on the server by lib/reading-plans.ts; the booking API
// always takes the price from there, never from the browser.
export type ReadingPackage = {
  key: string; // stable id, used in links like /booking?package=<key>
  name: string;
  price: number; // USD
  /** One line for the plan card and promo cards on guide pages. */
  pitch: string;
  /** "What's included", one item per line in the admin text box. */
  features: string[];
  popular: boolean;
  /** Asks for a preferred session date on the booking form. */
  liveSession: boolean;
  active: boolean;
};

export const DEFAULT_READING_PACKAGES: ReadingPackage[] = [
  {
    key: "name-numerology",
    name: "Name Numerology",
    price: 49.99,
    pitch: "What your name reveals — from your Lo-Shu grid to the sound and vibration of your name.",
    features: [
      "Lo-Shu Grid",
      "Name Numerology Prediction",
      "First Name Number",
      "Name Number",
      "Sound and Vibrations",
      "Prediction Based on First Letter",
      "5 Year Analysis",
      "Missing Number Remedies",
    ],
    popular: false,
    liveSession: false,
    active: true,
  },
  {
    key: "mobile-numerology",
    name: "Mobile Numerology",
    price: 89.99,
    pitch: "Your mobile number and birth chart decoded, with the next five years, remedies and lucky numbers.",
    features: [
      "Mobile Number Prediction",
      "Recommended Mobile Number",
      "Birth Chart Predictions",
      "Next 5 Years Predictions",
      "Remedies for Missing Numbers",
      "Lo-Shu Grid and Vedic Grid Analysis",
      "Marriage and Relationship Analysis",
      "Health and Wealth Analysis",
      "Lucky and Unlucky Numbers",
      "Lucky and Unlucky Colours",
      "Numerology Dasha Charts",
      "Bracelet Recommendations",
      "Yantra Recommendations",
      "Lucky Mobile Wallpaper",
    ],
    popular: true,
    liveSession: false,
    active: true,
  },
];

export function findReadingPackage(plans: ReadingPackage[], key: string | null | undefined): ReadingPackage | null {
  return plans.find((p) => p.key === key) ?? null;
}
