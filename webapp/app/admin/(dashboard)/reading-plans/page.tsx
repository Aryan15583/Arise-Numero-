"use client";

import { useEffect, useState } from "react";
import { adminFetchJson } from "@/lib/admin-api";
import { useAdminToast } from "@/components/admin/useAdminToast";
import { useAdminCurrency } from "@/components/admin/AdminCurrency";
import type { ReadingPackage } from "@/lib/reading-packages";

// A plan as edited here: "What's included" is one text box (one item per
// line) and the price is typed in the admin currency menu's currency.
type Draft = Omit<ReadingPackage, "features" | "price"> & { featuresText: string; priceText: string; priceUsd: number };

const toDraft = (p: ReadingPackage, toText: (usd: number) => string): Draft => ({
  ...p,
  featuresText: p.features.join("\n"),
  priceUsd: p.price,
  priceText: toText(p.price),
});

const fromDraft = (d: Draft): ReadingPackage => ({
  key: d.key,
  name: d.name.trim(),
  // Kept precise so a price typed in rupees shows back exactly (₹999, not ₹998.66).
  price: Math.round(d.priceUsd * 1e6) / 1e6,
  pitch: d.pitch.trim(),
  features: d.featuresText.split("\n").map(cleanLine).filter(Boolean),
  popular: d.popular,
  liveSession: d.liveSession,
  active: d.active,
});

// Tidies a pasted line: "• Item", "1. Item", "1) Item" or a table row
// "| 1 | Item |" become "Item" (but "5 Year Analysis" stays as it is).
function cleanLine(line: string): string {
  let l = line.trim();
  if (l.startsWith("|")) {
    const cells = l.split("|").map((c) => c.trim()).filter(Boolean);
    l = cells.filter((c) => !/^\d+$/.test(c)).pop() ?? "";
  }
  return l.replace(/^[•\-*✓]\s*/, "").replace(/^\d+[.)]\s+/, "").trim();
}

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "plan";
}

export default function AdminReadingPlansPage() {
  const { showToast, ToastEl } = useAdminToast();
  const { currency, rateOf, money } = useAdminCurrency();
  const rate = currency === "USD" ? 1 : rateOf(currency) || 1;
  const toText = (usd: number) => String(Math.round(usd * rate * 100) / 100);

  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [saved, setSaved] = useState("");
  const [saving, setSaving] = useState(false);
  const [priceCurrency, setPriceCurrency] = useState(currency);

  useEffect(() => {
    adminFetchJson<ReadingPackage[]>("/api/admin/reading-plans")
      .then((plans) => {
        setDrafts(plans.map((p) => toDraft(p, toText)));
        setSaved(JSON.stringify(plans));
      })
      .catch(() => {});
    // Load once; prices are re-shown below when the currency changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // When the admin currency changes, show the same prices in the new currency.
  if (drafts && priceCurrency !== currency) {
    setPriceCurrency(currency);
    setDrafts(drafts.map((d) => ({ ...d, priceText: toText(d.priceUsd) })));
  }

  if (!drafts) {
    return (
      <>
        <Header />
        <div className="card"><div className="card-body" style={{ padding: 24 }}>Loading…</div></div>
      </>
    );
  }

  const plans = drafts.map(fromDraft);
  const dirty = JSON.stringify(plans) !== saved;
  const problem =
    drafts.find((d) => !d.name.trim()) ? "Every plan needs a name." :
    drafts.find((d) => !(d.priceUsd >= 0.5)) ? "Every plan needs a price." :
    null;

  const update = (key: string, patch: Partial<Draft>) => setDrafts(drafts.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  const move = (i: number, by: number) => {
    const next = [...drafts];
    const [item] = next.splice(i, 1);
    next.splice(i + by, 0, item);
    setDrafts(next);
  };

  function addPlan() {
    if (!drafts) return;
    const base = slugify("new-reading");
    let key = base;
    for (let n = 2; drafts.some((d) => d.key === key); n++) key = `${base}-${n}`;
    setDrafts([
      ...drafts,
      { key, name: "", pitch: "", featuresText: "", priceText: "", priceUsd: 0, popular: false, liveSession: false, active: true },
    ]);
  }

  function removePlan(d: Draft) {
    if (!drafts) return;
    if (!confirm(`Delete the plan "${d.name || "untitled"}"? Past bookings keep their plan name.`)) return;
    setDrafts(drafts.filter((x) => x.key !== d.key));
  }

  async function save() {
    if (!drafts) return;
    setSaving(true);
    try {
      // A new plan's link id follows its name the first time it's saved.
      const known = new Set((JSON.parse(saved || "[]") as ReadingPackage[]).map((p) => p.key));
      const used = new Set<string>();
      const out = plans.map((p) => {
        let key = p.key;
        if (!known.has(key) && key.startsWith("new-reading")) {
          const base = slugify(p.name);
          key = base;
          for (let n = 2; used.has(key) || (known.has(key) && key !== p.key); n++) key = `${base}-${n}`;
        }
        used.add(key);
        return { ...p, key };
      });
      const next = await adminFetchJson<ReadingPackage[]>("/api/admin/reading-plans", { method: "PUT", body: JSON.stringify(out) });
      setDrafts(next.map((p) => toDraft(p, toText)));
      setSaved(JSON.stringify(next));
      showToast("Reading plans saved — Book a Reading shows them now.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save.", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Header />
      <p className="options-intro">
        The plans on <a href="/booking" target="_blank" rel="noopener noreferrer">Book a Reading</a>, in this order. Prices are in {currency} (change it in the
        currency menu). Past bookings keep the plan name and price they were booked at.
      </p>

      {drafts.map((d, i) => (
        <div className="card reading-plan-admin" key={d.key}>
          <div className="card-header">
            <span className="card-title">{i + 1}. {d.name || "New plan"}{!d.active && <span className="badge badge-inactive" style={{ marginLeft: 8 }}>Hidden</span>}</span>
            <div style={{ display: "flex", gap: 6 }}>
              <button className="btn btn-sm btn-ghost" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${d.name || "plan"} up`}>↑</button>
              <button className="btn btn-sm btn-ghost" onClick={() => move(i, 1)} disabled={i === drafts.length - 1} aria-label={`Move ${d.name || "plan"} down`}>↓</button>
              <button className="btn btn-sm btn-ghost" onClick={() => removePlan(d)}>Delete</button>
            </div>
          </div>
          <div className="card-body">
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label" htmlFor={`name-${d.key}`}>Plan name</label>
                <input id={`name-${d.key}`} className="form-input" maxLength={80} value={d.name} placeholder="e.g. Name Numerology" onChange={(e) => update(d.key, { name: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor={`price-${d.key}`}>Price ({currency})</label>
                <input
                  id={`price-${d.key}`}
                  className="form-input"
                  type="number"
                  min={0}
                  step="any"
                  inputMode="decimal"
                  value={d.priceText}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    update(d.key, { priceText: e.target.value, priceUsd: Number.isFinite(v) && v > 0 ? v / rate : 0 });
                  }}
                />
                {currency !== "USD" && d.priceUsd > 0 && <p className="form-hint">= ${d.priceUsd.toFixed(2)} · shoppers see {money(d.priceUsd)} in {currency}</p>}
              </div>
              <div className="form-full">
                <label className="form-label" htmlFor={`pitch-${d.key}`}>Short description</label>
                <input id={`pitch-${d.key}`} className="form-input" maxLength={200} value={d.pitch} placeholder="One line shown on guide pages" onChange={(e) => update(d.key, { pitch: e.target.value })} />
              </div>
              <div className="form-full">
                <label className="form-label" htmlFor={`features-${d.key}`}>What&apos;s included — one item per line</label>
                <textarea
                  id={`features-${d.key}`}
                  className="form-input"
                  rows={Math.min(16, Math.max(5, d.featuresText.split("\n").length + 1))}
                  value={d.featuresText}
                  placeholder={"Lo-Shu Grid\nName Numerology Prediction\nFirst Name Number"}
                  onChange={(e) => update(d.key, { featuresText: e.target.value })}
                />
                <p className="form-hint">Each line becomes a ✓ item on the plan card. Bullets and numbers you paste in are removed.</p>
              </div>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 20, marginTop: 8 }}>
              <Toggle on={d.active} label="Shown on the site" onChange={(active) => update(d.key, { active })} />
              <Toggle on={d.popular} label="“Most popular” badge" onChange={(popular) => update(d.key, { popular })} />
              <Toggle on={d.liveSession} label="Includes a live session (asks for a date)" onChange={(liveSession) => update(d.key, { liveSession })} />
            </div>
          </div>
        </div>
      ))}

      <div style={{ display: "flex", gap: 12, justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" }}>
        <button className="btn btn-ghost" onClick={addPlan} disabled={drafts.length >= 12}>+ Add a plan</button>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          {problem && <span className="text-danger">{problem}</span>}
          {!problem && !plans.some((p) => p.active) && <span className="text-danger">No plan is shown — Book a Reading will be empty.</span>}
          <button className="btn btn-primary" onClick={save} disabled={!dirty || saving || !!problem}>
            {saving ? "Saving…" : dirty ? "Save plans" : "Saved"}
          </button>
        </div>
      </div>
      {ToastEl}
    </>
  );
}

function Toggle({ on, label, onChange }: { on: boolean; label: string; onChange: (on: boolean) => void }) {
  return (
    <div className="toggle-wrap" style={{ marginTop: 0 }}>
      <button type="button" className={`toggle ${on ? "on" : ""}`} aria-pressed={on} aria-label={label} onClick={() => onChange(!on)} />
      <span className="toggle-label">{label}</span>
    </div>
  );
}

function Header() {
  return (
    <div className="page-header">
      <div>
        <div className="page-title">Reading Plans</div>
        <div className="page-subtitle">Names, prices and what&apos;s included for each numerology reading</div>
      </div>
    </div>
  );
}
