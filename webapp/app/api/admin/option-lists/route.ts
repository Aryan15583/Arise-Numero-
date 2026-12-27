import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/require-admin";
import { adminOptionListsSchema, formatZodError } from "@/lib/validation";
import { getClientIp } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";
import { getOptionLists, setOptionLists } from "@/lib/catalogue-options";

// ADMIN: the bead size and badge choices offered in the product form.
export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  return NextResponse.json(await getOptionLists());
}

export async function PUT(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const body = await req.json().catch(() => ({}));
  const parsed = adminOptionListsSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });

  const saved = await setOptionLists(parsed.data);
  await logAudit("option_lists.update", "Updated bead sizes and badges", getClientIp(req));
  return NextResponse.json(saved);
}
