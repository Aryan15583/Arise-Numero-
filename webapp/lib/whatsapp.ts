// WhatsApp alerts to the shop owner through Meta's WhatsApp Business Cloud
// API. Inert until WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID are set in
// Vercel (setup steps: TODO.md, "WhatsApp booking alerts").
//
// WhatsApp only lets a business start a conversation with an approved
// message template, so the alert is sent as the template named in
// WHATSAPP_TEMPLATE (default "new_booking_alert"), whose body has four
// variables: {{1}} plan, {{2}} price, {{3}} customer name, {{4}} customer
// contact number.

export const WHATSAPP_TEMPLATE_BODY =
  "New booking on Arise Numero: {{1}} ({{2}}). Customer: {{3}}, {{4}}. See full details in Admin, Bookings.";

function env(name: string): string {
  return (process.env[name] || "").trim();
}

export function isWhatsAppConfigured(): boolean {
  return !!(env("WHATSAPP_TOKEN") && env("WHATSAPP_PHONE_NUMBER_ID"));
}

/** "+91 98765 43210" → "919876543210"; null if it can't be a full international number. */
export function normalizeWhatsAppNumber(input: string | null | undefined): string | null {
  const digits = (input || "").replace(/\D/g, "").replace(/^00/, "");
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

// Template variables may not contain new lines, tabs or more than four
// spaces in a row, and must not be empty.
function param(text: string): { type: "text"; text: string } {
  const clean = text.replace(/[\r\n\t]+/g, " ").replace(/ {2,}/g, " ").trim().slice(0, 200);
  return { type: "text", text: clean || "-" };
}

export type WhatsAppResult = { ok: true } | { ok: false; error: string };

/** Sends the booking-alert template to `to`. Never throws. */
export async function sendWhatsAppBookingAlert(
  to: string,
  vars: { plan: string; price: string; name: string; phone: string }
): Promise<WhatsAppResult> {
  if (!isWhatsAppConfigured()) return { ok: false, error: "WhatsApp isn't set up: WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID are missing in Vercel." };
  const number = normalizeWhatsAppNumber(to);
  if (!number) return { ok: false, error: "The WhatsApp number needs the country code, e.g. +91 98765 43210." };

  const base = (env("WHATSAPP_API_BASE") || "https://graph.facebook.com").replace(/\/+$/, "");
  const version = env("WHATSAPP_API_VERSION") || "v23.0";
  const url = `${base}/${version}/${encodeURIComponent(env("WHATSAPP_PHONE_NUMBER_ID"))}/messages`;
  const body = {
    messaging_product: "whatsapp",
    to: number,
    type: "template",
    template: {
      name: env("WHATSAPP_TEMPLATE") || "new_booking_alert",
      language: { code: env("WHATSAPP_TEMPLATE_LANG") || "en" },
      components: [
        { type: "body", parameters: [param(vars.plan), param(vars.price), param(vars.name), param(vars.phone)] },
      ],
    },
  };

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${env("WHATSAPP_TOKEN")}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return { ok: true };
    const data = (await res.json().catch(() => null)) as { error?: { message?: string; code?: number; error_data?: { details?: string } } } | null;
    const e = data?.error;
    const detail = [e?.message, e?.error_data?.details].filter(Boolean).join(" — ") || `HTTP ${res.status}`;
    const error = explain(e?.code, res.status, detail);
    console.error(`[whatsapp] alert to …${number.slice(-4)} failed: ${error}`);
    return { ok: false, error };
  } catch (err) {
    const error = err instanceof Error && err.name === "TimeoutError" ? "WhatsApp didn't answer in time." : "Couldn't reach WhatsApp.";
    console.error(`[whatsapp] alert failed: ${error}`, err instanceof Error ? err.message : err);
    return { ok: false, error };
  }
}

// Meta's error codes, in words the owner can act on.
function explain(code: number | undefined, status: number, detail: string): string {
  if (status === 401 || code === 190) return `WhatsApp rejected the access token (WHATSAPP_TOKEN) — it may have expired. ${detail}`;
  if (code === 132001) return `The message template wasn't found or isn't approved yet. ${detail}`;
  if (code === 132000) return `The message template's variables don't match (it needs exactly 4). ${detail}`;
  if (code === 131030) return `This number isn't on the test number's allowed list in Meta — add it under WhatsApp → API Setup. ${detail}`;
  if (code === 100 || code === 33) return `The phone number ID (WHATSAPP_PHONE_NUMBER_ID) looks wrong. ${detail}`;
  return detail;
}
