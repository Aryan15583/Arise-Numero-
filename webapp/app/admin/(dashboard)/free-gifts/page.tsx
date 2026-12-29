"use client";

import { useEffect, useState } from "react";
import { adminFetchJson } from "@/lib/admin-api";
import { useAdminToast } from "@/components/admin/useAdminToast";
import { useAdminCurrency } from "@/components/admin/AdminCurrency";
import { giftForAmount, sortTiers, type FreeGiftSettings, type FreeGiftTier } from "@/lib/free-gift-rules";

type ProductOption = { id: string; name: string; imageUrl: string | null };

const STEP = 50;
const newId = () => `tier_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// Free gifts by order value: e.g. every order gets a crystal plate, orders of
// ₹1,000 or more get a bracelet instead. The highest tier an order reaches wins.
export default function AdminFreeGiftsPage() {
  const { showToast, ToastEl } = useAdminToast();
  const [settings, setSettings] = useState<FreeGiftSettings | null>(null);
  const [saved, setSaved] = useState("");
  const [saving, setSaving] = useState(false);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [preview, setPreview] = useState(1000);
  // Tiers are stored in rupees; amounts are shown and typed in the admin
  // currency menu's currency, converted with the shop's rates.
  const { currency, rateOf } = useAdminCurrency();
  const inrRate = rateOf("INR") || 1;
  const curRate = currency === "USD" ? 1 : rateOf(currency) || 1;
  const toCur = (inr: number) => (inr / inrRate) * curRate;
  const fromCur = (v: number) => Math.round(((v / curRate) * inrRate) * 100) / 100;
  const rupees = (inr: number) => formatMoney(toCur(inr), currency);
  const symbol = currencySymbol(currency);

  useEffect(() => {
    adminFetchJson<FreeGiftSettings>("/api/admin/free-gifts")
      .then((s) => {
        setSettings(s);
        setSaved(JSON.stringify(s));
      })
      .catch(() => {});
    adminFetchJson<{ items: ProductOption[] }>("/api/admin/products?pageSize=100")
      .then((r) => setProducts(r.items))
      .catch(() => {});
  }, []);

  if (!settings) {
    return (
      <>
        <Header example={`${rupees(0)} → plate, ${rupees(1000)} → bracelet`} />
        <div className="card"><div className="card-body" style={{ padding: 24 }}>Loading…</div></div>
      </>
    );
  }

  const max = settings.sliderMaxInr;
  const tiers = settings.tiers;
  const dirty = JSON.stringify(settings) !== saved;
  const sorted = sortTiers(tiers);
  const duplicate = new Set(tiers.map((t) => t.minInr)).size !== tiers.length;
  const missingName = tiers.some((t) => !t.gift.trim());
  const { current: previewGift } = giftForAmount(tiers, preview);

  const update = (next: Partial<FreeGiftSettings>) => setSettings({ ...settings, ...next });
  const updateTier = (id: string, patch: Partial<FreeGiftTier>) =>
    update({ tiers: tiers.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
  const removeTier = (id: string) => update({ tiers: tiers.filter((t) => t.id !== id) });

  function addTier() {
    // Start the new tier above the highest one, so it never collides.
    const top = sorted.length ? sorted[sorted.length - 1].minInr : -STEP * 20;
    const minInr = Math.min(top + STEP * 20, 1_000_000);
    update({ tiers: [...tiers, { id: newId(), minInr, gift: "", productId: null }], sliderMaxInr: Math.max(max, minInr) });
  }

  function setMax(value: number) {
    // Never shrink the slider below a tier that's already set.
    const highest = sorted.length ? sorted[sorted.length - 1].minInr : 0;
    update({ sliderMaxInr: Math.max(value, highest, 500) });
  }

  async function save() {
    if (!settings) return;
    setSaving(true);
    try {
      const next = await adminFetchJson<FreeGiftSettings>("/api/admin/free-gifts", { method: "PUT", body: JSON.stringify(settings) });
      setSettings(next);
      setSaved(JSON.stringify(next));
      showToast("Free gifts saved.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save.", "error");
    } finally {
      setSaving(false);
    }
  }

  const pct = (v: number) => `${Math.min(100, (v / max) * 100)}%`;

  return (
    <>
      <Header example={`${rupees(0)} → plate, ${rupees(1000)} → bracelet`} />

      <div className="card">
        <div className="card-header">
          <span className="card-title">Status</span>
        </div>
        <div style={{ padding: "16px 24px 20px" }}>
          <div className="toggle-wrap">
            <button
              type="button"
              className={`toggle ${settings.enabled ? "on" : ""}`}
              onClick={() => update({ enabled: !settings.enabled })}
              aria-pressed={settings.enabled}
              aria-label="Offer free gifts"
            />
            <span className="toggle-label">{settings.enabled ? "Free gifts are on — shoppers see them in the cart and checkout" : "Free gifts are off"}</span>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <span className="card-title">Price range</span>
          <label className="gift-max">
            Slider up to {symbol}
            <CurrencyInput
              className="form-input"
              currency={currency}
              value={toCur(max)}
              onChange={(v) => setMax(Math.round(fromCur(v)))}
              ariaLabel={`Highest value on the slider, in ${currency}`}
            />
          </label>
        </div>
        <div style={{ padding: "8px 24px 24px" }}>
          <div className="gift-track" aria-hidden="true">
            {sorted.map((t, i) => {
              const end = sorted[i + 1]?.minInr ?? max;
              return <span key={t.id} className="gift-band" style={{ left: pct(t.minInr), width: `calc(${pct(end)} - ${pct(t.minInr)})` }} />;
            })}
            {sorted.map((t, i) => (
              <span key={t.id} className={`gift-marker ${i % 2 ? "below" : ""} ${t.minInr / max < 0.15 ? "start" : t.minInr / max > 0.85 ? "end" : ""}`} style={{ left: pct(t.minInr) }}>
                <span className="gift-marker-label">
                  <strong>{rupees(t.minInr)}</strong> {t.gift || "…"}
                </span>
              </span>
            ))}
          </div>
          <div className="gift-scale" aria-hidden="true"><span>{rupees(0)}</span><span>{rupees(max / 2)}</span><span>{rupees(max)}</span></div>

          <div className="gift-preview">
            <label htmlFor="gift-preview">Try an order value: <strong>{rupees(preview)}</strong></label>
            <input id="gift-preview" type="range" min={0} max={max} step={STEP} value={Math.min(preview, max)} onChange={(e) => setPreview(Number(e.target.value))} />
            <p>{previewGift ? <>An order of {rupees(preview)} gets: <strong>🎁 {previewGift.gift || "(unnamed gift)"}</strong></> : <>An order of {rupees(preview)} gets no free gift.</>}</p>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <span className="card-title">Gift tiers</span>
          <button className="btn btn-sm btn-primary" onClick={addTier} disabled={tiers.length >= 20}>+ Add gift</button>
        </div>
        {tiers.length === 0 ? (
          <div style={{ padding: "16px 24px 20px" }} className="text-muted">
            No gifts yet. Add one — for example {rupees(0)} → Crystal plate (every order), {rupees(1000)} → Bracelet.
          </div>
        ) : (
          <div className="gift-tiers">
            {sorted.map((t) => (
              <div className="gift-tier" key={t.id}>
                <div className="gift-tier-amount">
                  <label className="form-label" htmlFor={`min-${t.id}`}>Orders from</label>
                  <div className="gift-amount-row">
                    <span>{symbol}</span>
                    <CurrencyInput
                      id={`min-${t.id}`}
                      className="form-input"
                      currency={currency}
                      value={toCur(t.minInr)}
                      onChange={(cur) => {
                        const v = Math.max(0, fromCur(cur));
                        update({ tiers: tiers.map((x) => (x.id === t.id ? { ...x, minInr: v } : x)), sliderMaxInr: Math.max(max, Math.ceil(v)) });
                      }}
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={max}
                    step={STEP}
                    value={Math.min(t.minInr, max)}
                    onChange={(e) => updateTier(t.id, { minInr: Number(e.target.value) })}
                    aria-label={`Order value for ${t.gift || "this gift"}`}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor={`gift-${t.id}`}>Free gift</label>
                  <input
                    id={`gift-${t.id}`}
                    className="form-input"
                    maxLength={80}
                    placeholder="e.g. Crystal plate"
                    value={t.gift}
                    onChange={(e) => updateTier(t.id, { gift: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor={`prod-${t.id}`}>Photo from product (optional)</label>
                  <select
                    id={`prod-${t.id}`}
                    className="form-input"
                    value={t.productId ?? ""}
                    onChange={(e) => {
                      const p = products.find((x) => x.id === e.target.value);
                      updateTier(t.id, { productId: p?.id ?? null, gift: t.gift.trim() ? t.gift : p?.name ?? t.gift });
                    }}
                  >
                    <option value="">No photo</option>
                    {t.productId && !products.some((p) => p.id === t.productId) && <option value={t.productId}>{t.productId}</option>}
                    {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <button className="btn btn-sm btn-ghost gift-remove" onClick={() => removeTier(t.id)} aria-label={`Remove ${t.gift || "this gift"}`}>Remove</button>
              </div>
            ))}
          </div>
        )}
        <p className="form-hint" style={{ padding: "0 24px 16px" }}>
          Order value means the cart total after any coupon, before shipping. Each order gets one gift: the highest tier it reaches. The gift shows on the order in Orders and in the customer&apos;s confirmation email — remember to pack it.
        </p>
      </div>

      <div style={{ display: "flex", gap: 12, justifyContent: "flex-end", alignItems: "center" }}>
        {duplicate && <span className="text-danger">Two gifts start at the same amount.</span>}
        {!duplicate && missingName && <span className="text-danger">Every gift needs a name.</span>}
        <button className="btn btn-primary" onClick={save} disabled={!dirty || saving || duplicate || missingName}>
          {saving ? "Saving…" : dirty ? "Save changes" : "Saved"}
        </button>
      </div>
      {ToastEl}
    </>
  );
}

function Header({ example }: { example: string }) {
  return (
    <div className="page-header">
      <div>
        <div className="page-title">Free Gifts</div>
        <div className="page-subtitle">Give a free gift with orders above an amount — e.g. {example}</div>
      </div>
    </div>
  );
}

function formatMoney(amount: number, currency: string): string {
  const whole = Math.abs(amount - Math.round(amount)) < 0.005;
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en", {
      style: "currency",
      currency,
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: whole ? 0 : 2,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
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

// A number box for an amount in the chosen currency. Keeps the typed text
// while editing (the stored rupee value is converted back and forth).
function CurrencyInput({ id, className, currency, value, onChange, ariaLabel }: {
  id?: string;
  className?: string;
  currency: string;
  value: number;
  onChange: (value: number) => void;
  ariaLabel?: string;
}) {
  const [draft, setDraft] = useState<{ currency: string; text: string } | null>(null);
  const shown = String(Math.round(value * 100) / 100);
  return (
    <input
      id={id}
      type="number"
      min={0}
      step="any"
      inputMode="decimal"
      className={className}
      aria-label={ariaLabel}
      value={draft && draft.currency === currency ? draft.text : shown}
      onChange={(e) => {
        setDraft({ currency, text: e.target.value });
        onChange(Math.max(0, parseFloat(e.target.value) || 0));
      }}
      onBlur={() => setDraft(null)}
    />
  );
}
