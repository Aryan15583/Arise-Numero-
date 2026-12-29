import { cache } from "react";
import { prisma } from "./db";
import { DEFAULT_READING_PACKAGES, type ReadingPackage } from "./reading-packages";

const KEY = "reading_plans";

// All plans in display order (hidden ones too), as saved in Admin → Reading
// Plans; the starting plans until the admin first saves.
async function loadPlans(): Promise<ReadingPackage[]> {
  const row = await prisma.adminSetting.findUnique({ where: { key: KEY } });
  if (!row) return DEFAULT_READING_PACKAGES;
  try {
    const v = JSON.parse(row.value);
    return Array.isArray(v) ? v : DEFAULT_READING_PACKAGES;
  } catch {
    return DEFAULT_READING_PACKAGES;
  }
}

const loadPlansCached = cache(loadPlans);

/** The plans for the site (shown ones only), or every plan for the admin. */
export async function getReadingPlans(includeHidden = false): Promise<ReadingPackage[]> {
  const plans = await loadPlansCached();
  return includeHidden ? plans : plans.filter((p) => p.active);
}

export async function setReadingPlans(plans: ReadingPackage[]): Promise<ReadingPackage[]> {
  const value = JSON.stringify(plans);
  await prisma.adminSetting.upsert({ where: { key: KEY }, update: { value }, create: { key: KEY, value } });
  return plans;
}
