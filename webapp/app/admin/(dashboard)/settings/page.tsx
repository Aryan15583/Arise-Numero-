"use client";

import { useEffect, useState } from "react";
import { adminFetchJson } from "@/lib/admin-api";
import { useAdminToast } from "@/components/admin/useAdminToast";
import { useAdminCurrency } from "@/components/admin/AdminCurrency";

type SiteConfig = {
  storeName: string;
  supportEmail: string;
  bookingAlertsEnabled: boolean;
  bookingAlertEmail: string;
  whatsappAlertsEnabled: boolean;
  whatsappAlertNumber: string;
  bccCustomerEmails: boolean;
  bccEmail: string;
  standardShippingUsd: number;
  expressShippingUsd: number;
  freeShippingThresholdUsd: number;
  bankTransferInstructions: string;
  announcementText: string;
  announcementLink: string;
  exchangeRates: { USD: number; INR: number; EUR: number; GBP: number; AUD: number };
  paymentMethods: Record<MethodId, boolean>;
  // Read-only: whether each gateway's keys are set in Vercel (and its mode).
  gateways?: { razorpay: string | null; cashfree: string | null; paypal: string | null; whatsapp?: string | null };
};

type MethodId = "cod" | "razorpay" | "cashfree" | "paypal" | "bank_transfer";
const METHODS: { id: MethodId; label: string; gateway?: "razorpay" | "cashfree" | "paypal" }[] = [
  { id: "cod", label: "Cash on Delivery" },
  { id: "razorpay", label: "UPI / Google Pay / Card — Razorpay", gateway: "razorpay" },
  { id: "cashfree", label: "UPI / Google Pay / Card — Cashfree", gateway: "cashfree" },
  { id: "paypal", label: "PayPal", gateway: "paypal" },
  { id: "bank_transfer", label: "Bank Transfer" },
];

export default function AdminSettingsPage() {
  const { showToast, ToastEl } = useAdminToast();

  const [config, setConfig] = useState<SiteConfig | null>(null);
  // Shipping boxes are typed in the admin currency menu's currency. The shop's
  // own currencies use the rates being edited on this page.
  const { currency: entryCurrency, rateOf } = useAdminCurrency();
  const formRates = config?.exchangeRates as Record<string, number> | undefined;
  const entryRate = entryCurrency === "USD" ? 1 : formRates?.[entryCurrency] || rateOf(entryCurrency);
  const [savingConfig, setSavingConfig] = useState(false);
  const [loggingOutEverywhere, setLoggingOutEverywhere] = useState(false);

  useEffect(() => {
    adminFetchJson<SiteConfig>("/api/admin/settings/site").then(setConfig).catch(() => {});
  }, []);

  async function logoutEverywhere() {
    if (!confirm("This will sign out every other device/browser currently logged into the admin panel. Continue?")) return;
    setLoggingOutEverywhere(true);
    try {
      await adminFetchJson("/api/admin/logout-everywhere", { method: "POST" });
      showToast("✅ All other sessions have been signed out.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not do that.", "error");
    } finally {
      setLoggingOutEverywhere(false);
    }
  }

  async function saveConfig() {
    if (!config) return;
    setSavingConfig(true);
    try {
      const updated = await adminFetchJson<SiteConfig>("/api/admin/settings/site", {
        method: "PUT",
        body: JSON.stringify(config),
      });
      setConfig(updated);
      showToast("✅ Store settings updated.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save settings.", "error");
    } finally {
      setSavingConfig(false);
    }
  }

  return (
    <>
      <div className="page-header"><div className="page-title">Settings</div></div>

      <div className="card">
        <div className="card-header"><span className="card-title">🏬 Store Settings</span></div>
        <div className="card-body">
          {!config ? (
            <p className="page-subtitle">Loading…</p>
          ) : (
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Store Name</label>
                <input className="form-input" value={config.storeName} onChange={(e) => setConfig({ ...config, storeName: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Support Email</label>
                <input className="form-input" value={config.supportEmail} onChange={(e) => setConfig({ ...config, supportEmail: e.target.value })} />
              </div>
              <div className="form-full">
                <label className="form-label" htmlFor="booking-alert-email">New booking alerts</label>
                <div className="toggle-wrap" style={{ marginTop: 0, marginBottom: 8 }}>
                  <button
                    type="button"
                    className={`toggle ${config.bookingAlertsEnabled !== false ? "on" : ""}`}
                    aria-pressed={config.bookingAlertsEnabled !== false}
                    aria-label="Email me when someone books a reading"
                    onClick={() => setConfig({ ...config, bookingAlertsEnabled: config.bookingAlertsEnabled === false })}
                  />
                  <span className="toggle-label">Email me when someone books a reading</span>
                </div>
                {config.bookingAlertsEnabled !== false && (
                  <>
                    <input
                      id="booking-alert-email"
                      className="form-input"
                      type="email"
                      value={config.bookingAlertEmail || ""}
                      placeholder={config.supportEmail || "you@example.com"}
                      onChange={(e) => setConfig({ ...config, bookingAlertEmail: e.target.value })}
                    />
                    <p className="form-hint">
                      Each new booking is emailed here with the customer&apos;s name, contact number, birth details and plan. Leave empty to use the
                      Support Email ({config.supportEmail || "not set"}).
                    </p>
                  </>
                )}
                <div style={{ marginTop: 18 }}>
                  <label className="form-label" htmlFor="bcc-email">Copies of customer emails</label>
                  <div className="toggle-wrap" style={{ marginTop: 0, marginBottom: 8 }}>
                    <button
                      type="button"
                      className={`toggle ${config.bccCustomerEmails !== false ? "on" : ""}`}
                      aria-pressed={config.bccCustomerEmails !== false}
                      aria-label="Send me a hidden copy (BCC) of customer emails"
                      onClick={() => setConfig({ ...config, bccCustomerEmails: config.bccCustomerEmails === false })}
                    />
                    <span className="toggle-label">Send me a hidden copy (BCC) of customer emails</span>
                  </div>
                  {config.bccCustomerEmails !== false && (
                    <>
                      <input
                        id="bcc-email"
                        className="form-input"
                        type="email"
                        value={config.bccEmail || ""}
                        placeholder={config.supportEmail || "you@example.com"}
                        onChange={(e) => setConfig({ ...config, bccEmail: e.target.value })}
                      />
                      <p className="form-hint">
                        Order confirmations, order status updates and booking confirmations are copied here; customers don&apos;t see this
                        address. Leave empty to use the Support Email ({config.supportEmail || "not set"}).
                      </p>
                    </>
                  )}
                </div>
                <WhatsAppAlertField
                  enabled={!!config.whatsappAlertsEnabled}
                  number={config.whatsappAlertNumber || ""}
                  keysSet={!!config.gateways?.whatsapp}
                  onChange={(patch) => setConfig({ ...config, ...patch })}
                  showToast={showToast}
                />
              </div>
              <MoneyField
                id="ship-standard"
                label="Standard Shipping"
                usd={config.standardShippingUsd}
                currency={entryCurrency}
                rate={entryRate}
                onChange={(usd) => setConfig({ ...config, standardShippingUsd: usd })}
              />
              <MoneyField
                id="ship-express"
                label="Express Shipping"
                usd={config.expressShippingUsd}
                currency={entryCurrency}
                rate={entryRate}
                onChange={(usd) => setConfig({ ...config, expressShippingUsd: usd })}
              />
              <MoneyField
                id="ship-free"
                label="Free Shipping on orders over"
                hint="Standard shipping is free once the cart (after any coupon) reaches this amount. Enter 0 to always charge shipping."
                usd={config.freeShippingThresholdUsd}
                currency={entryCurrency}
                rate={entryRate}
                onChange={(usd) => setConfig({ ...config, freeShippingThresholdUsd: usd })}
              />
              <div className="form-full">
                <label className="form-label" htmlFor="announcement-text">Announcement bar</label>
                <input
                  id="announcement-text"
                  className="form-input"
                  maxLength={160}
                  value={config.announcementText || ""}
                  onChange={(e) => setConfig({ ...config, announcementText: e.target.value })}
                  placeholder="e.g. Diwali sale — 15% off everything with code DIWALI15"
                />
                <input
                  className="form-input"
                  style={{ marginTop: 8 }}
                  maxLength={300}
                  value={config.announcementLink || ""}
                  onChange={(e) => setConfig({ ...config, announcementLink: e.target.value })}
                  placeholder="Optional link, e.g. /shop or https://…"
                  aria-label="Announcement link"
                />
                <p className="form-hint">Shown in a slim bar at the top of every page. Leave the text empty to hide it. Visitors can dismiss it; changing the text shows it again.</p>
              </div>
              {config.paymentMethods?.bank_transfer && <div className="form-full">
                <label className="form-label" htmlFor="bank-instructions">Bank transfer instructions</label>
                <textarea
                  id="bank-instructions"
                  className="form-input"
                  rows={4}
                  maxLength={1000}
                  value={config.bankTransferInstructions || ""}
                  onChange={(e) => setConfig({ ...config, bankTransferInstructions: e.target.value })}
                  placeholder={"Account name, bank, account number / IFSC or IBAN, etc."}
                />
                <p className="form-hint">Shown only to customers who choose bank transfer — in their confirmation email and on the order-confirmed screen. Leave empty to say &quot;we&apos;ll email you our bank details&quot;.</p>
              </div>}
              <div className="form-full">
                <label className="form-label" style={{ marginBottom: 8, display: "block" }}>Currency Exchange Rates (per 1 USD)</label>
                <div className="form-grid form-grid-3">
                  {(["INR", "EUR", "GBP", "AUD"] as const).map((code) => (
                    <div className="form-group" key={code}>
                      <label className="form-label">{code}</label>
                      <input
                        type="number"
                        step="0.01"
                        className="form-input"
                        value={config.exchangeRates[code]}
                        onChange={(e) =>
                          setConfig({ ...config, exchangeRates: { ...config.exchangeRates, [code]: parseFloat(e.target.value) || 0 } })
                        }
                      />
                    </div>
                  ))}
                </div>
                <p className="form-hint">Update these periodically — they aren&apos;t pulled from a live feed. Takes effect immediately for all shoppers.</p>
              </div>
              <div className="form-full">
                <button className="btn btn-primary" onClick={saveConfig} disabled={savingConfig}>{savingConfig ? "Saving…" : "Save Store Settings"}</button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-header"><span className="card-title">💳 Payment Methods</span></div>
        <div className="card-body">
          <p style={{ fontSize: "0.875rem", color: "var(--text-muted)", marginBottom: 16 }}>
            Choose which payment options customers see at checkout. Online gateways also need their keys set in Vercel
            (Settings → Environment Variables; see <code>DEPLOY.md</code>) — until then they stay hidden even when switched on.
          </p>
          {!config ? (
            <p>Loading…</p>
          ) : (
            <>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {METHODS.map((m) => {
                  const on = !!config.paymentMethods?.[m.id];
                  const setUp = m.gateway ? config.gateways?.[m.gateway] ?? null : "ready";
                  return (
                    <div key={m.id} className="toggle-wrap" style={{ marginTop: 0 }}>
                      <button
                        type="button"
                        className={`toggle ${on ? "on" : ""}`}
                        aria-pressed={on}
                        aria-label={`Offer ${m.label}`}
                        onClick={() => setConfig({ ...config, paymentMethods: { ...config.paymentMethods, [m.id]: !on } })}
                      />
                      <span className="toggle-label">
                        {m.label}
                        {m.gateway && (
                          <span className={`badge ${setUp ? "badge-active" : "badge-inactive"}`} style={{ marginLeft: 8 }}>
                            {setUp ? (setUp === "configured" ? "Keys set" : `Keys set — ${setUp} mode`) : "Keys not set"}
                          </span>
                        )}
                        {on && m.gateway && !setUp && <span className="form-hint"> — hidden until its keys are set</span>}
                      </span>
                    </div>
                  );
                })}
              </div>
              {!METHODS.some((m) => config.paymentMethods?.[m.id] && (!m.gateway || config.gateways?.[m.gateway])) && (
                <p className="form-hint" style={{ color: "var(--error)", marginTop: 12 }}>
                  No payment method is available — customers won&apos;t be able to place orders.
                </p>
              )}
              <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={saveConfig} disabled={savingConfig}>
                {savingConfig ? "Saving…" : "Save payment methods"}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-header"><span className="card-title">🛡️ Sign-in, Sessions &amp; Activity</span></div>
        <div className="card-body">
          <p style={{ fontSize: "0.875rem", color: "var(--text-muted)", marginBottom: 12 }}>
            There&apos;s no PIN or password. Each sign-in uses a fresh one-time code emailed to the single admin
            address configured on the server (<code>ADMIN_LOGIN_EMAIL</code>) — it works once, expires in 10 minutes,
            and is replaced every time a new one is requested. Keep that mailbox secure (turn on 2-Step Verification).
          </p>
          <p style={{ fontSize: "0.875rem", color: "var(--text-muted)", marginBottom: 16 }}>
            If you think a device or browser you used is still signed in and shouldn&apos;t be — a shared/public
            computer, a lost phone — sign out everywhere except this session. Review recent admin activity in the{" "}
            <a href="/admin/audit-log">Audit Log</a>.
          </p>
          <button className="btn btn-danger" onClick={logoutEverywhere} disabled={loggingOutEverywhere}>
            {loggingOutEverywhere ? "Signing out…" : "🚪 Sign Out All Other Sessions"}
          </button>
        </div>
      </div>

      <div className="card">
        <div className="card-header"><span className="card-title">ℹ️ About</span></div>
        <div className="card-body">
          <p style={{ fontSize: "0.875rem", color: "var(--text-muted)", lineHeight: 1.7 }}>
            <strong>Arise Numero Admin Panel</strong><br />
            This page is not linked anywhere on the public site.<br />
            Your session is a secure, HTTP-only, SameSite=Strict cookie that expires after 8 hours, and is
            immediately invalidated if you sign out other sessions.<br />
            Login codes and attempts are rate-limited, and repeated wrong codes lock out the offending IP.<br />
            All data is stored in the SQLite database via Prisma — see <code>prisma/schema.prisma</code>.
          </p>
        </div>
      </div>

      {ToastEl}
    </>
  );
}

// A shipping amount typed in the currency chosen in the admin currency menu
// (₹ by default). Prices are stored in US dollars: the shop's own currencies
// convert with the rates on this page (as typed, before saving), others with
// the live daily rate. The dollar figure is shown underneath. Keeps the typed
// text while editing so the box doesn't jump as the value is converted.
function MoneyField({ id, label, hint, usd, currency, rate, onChange }: {
  id: string;
  label: string;
  hint?: string;
  usd: number;
  currency: string;
  rate: number;
  onChange: (usd: number) => void;
}) {
  const r = rate > 0 ? rate : 1;
  const shown = String(Math.round(usd * r * 100) / 100);
  const [draft, setDraft] = useState<{ currency: string; text: string } | null>(null);
  const text = draft && draft.currency === currency ? draft.text : shown;
  return (
    <div className="form-group">
      <label className="form-label" htmlFor={id}>{label} ({currencySymbol(currency)})</label>
      <input
        id={id}
        type="number"
        min={0}
        step="any"
        inputMode="decimal"
        className="form-input"
        value={text}
        onChange={(e) => {
          setDraft({ currency, text: e.target.value });
          const amount = parseFloat(e.target.value);
          onChange(Number.isFinite(amount) && amount > 0 ? Math.round((amount / r) * 1e6) / 1e6 : 0);
        }}
        onBlur={() => setDraft(null)}
      />
      <p className="form-hint" style={{ marginTop: 4 }}>
        {hint ? `${hint} ` : ""}
        {currency === "USD" ? "" : `= $${usd.toFixed(2)} at ${r} ${currency} per $1.`}
      </p>
    </div>
  );
}

function currencySymbol(code: string): string {
  try {
    const part = new Intl.NumberFormat(code === "INR" ? "en-IN" : "en", { style: "currency", currency: code, currencyDisplay: "narrowSymbol" })
      .formatToParts(0)
      .find((x) => x.type === "currency");
    return part?.value || code;
  } catch {
    return code;
  }
}

// WhatsApp copy of the booking alert: switch, number box, whether the Meta
// keys are set in Vercel, and a test button that sends the real template.
function WhatsAppAlertField({
  enabled,
  number,
  keysSet,
  onChange,
  showToast,
}: {
  enabled: boolean;
  number: string;
  keysSet: boolean;
  onChange: (patch: { whatsappAlertsEnabled?: boolean; whatsappAlertNumber?: string }) => void;
  showToast: (msg: string, kind?: "success" | "error") => void;
}) {
  const [testing, setTesting] = useState(false);
  async function sendTest() {
    setTesting(true);
    try {
      await adminFetchJson("/api/admin/whatsapp-test", { method: "POST", body: JSON.stringify({ number }) });
      showToast("✅ Test message sent — check WhatsApp on that phone.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not send the test message.", "error");
    } finally {
      setTesting(false);
    }
  }
  return (
    <div style={{ marginTop: 14 }}>
      <div className="toggle-wrap" style={{ marginTop: 0, marginBottom: 8 }}>
        <button
          type="button"
          className={`toggle ${enabled ? "on" : ""}`}
          aria-pressed={enabled}
          aria-label="Also send me a WhatsApp message"
          onClick={() => onChange({ whatsappAlertsEnabled: !enabled })}
        />
        <span className="toggle-label">
          Also send me a WhatsApp message{" "}
          <span className={`badge ${keysSet ? "badge-active" : "badge-inactive"}`} style={{ marginLeft: 6 }}>
            {keysSet ? "WhatsApp keys set" : "WhatsApp keys not set"}
          </span>
        </span>
      </div>
      {enabled && (
        <>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input
              id="whatsapp-alert-number"
              className="form-input"
              type="tel"
              inputMode="tel"
              style={{ flex: "1 1 220px" }}
              value={number}
              placeholder="+91 98765 43210"
              aria-label="WhatsApp number for booking alerts"
              onChange={(e) => onChange({ whatsappAlertNumber: e.target.value })}
            />
            <button type="button" className="btn btn-ghost" onClick={sendTest} disabled={testing || !keysSet || !number.trim()}>
              {testing ? "Sending…" : "Send test message"}
            </button>
          </div>
          <p className="form-hint">
            {keysSet
              ? "Your WhatsApp number with the country code. Save the settings to start getting alerts; the test uses the number in the box."
              : "Add WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID in Vercel and redeploy first (steps in TODO.md). Until then no WhatsApp message is sent."}
          </p>
        </>
      )}
    </div>
  );
}
