"use client";

import { useEffect, useState } from "react";
import { adminFetchJson } from "@/lib/admin-api";
import { ChipEditor } from "./ChipEditor";
import type { AdminToast } from "./types";

type Lists = { beadSizes: string[]; badges: string[] };

// Product Options → Bead sizes & badges: the dropdown choices in the product form.
export function ListsPanel({ showToast }: { showToast: AdminToast }) {
  const [lists, setLists] = useState<Lists | null>(null);
  const [saved, setSaved] = useState<string>("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    adminFetchJson<Lists>("/api/admin/option-lists")
      .then((l) => {
        setLists(l);
        setSaved(JSON.stringify(l));
      })
      .catch(() => {});
  }, []);

  async function save() {
    if (!lists) return;
    setSaving(true);
    try {
      const next = await adminFetchJson<Lists>("/api/admin/option-lists", { method: "PUT", body: JSON.stringify(lists) });
      setLists(next);
      setSaved(JSON.stringify(next));
      showToast("Bead sizes and badges saved.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save.", "error");
    } finally {
      setSaving(false);
    }
  }

  if (!lists) return <div className="card"><div className="card-body" style={{ padding: 24 }}>Loading…</div></div>;
  const dirty = JSON.stringify(lists) !== saved;

  return (
    <>
      <p className="options-intro">The choices offered in the product form. Removing one doesn&apos;t change products that already use it.</p>
      <div className="card">
        <div className="card-header"><span className="card-title">Bead sizes</span></div>
        <div style={{ padding: "16px 24px 20px" }}>
          <ChipEditor values={lists.beadSizes} onChange={(beadSizes) => setLists({ ...lists, beadSizes })} placeholder="e.g. 14mm" maxLength={20} label="bead sizes" />
          <p className="form-hint" style={{ marginTop: 8 }}>Shown on product pages for beaded types, and as the shop&apos;s Bead Size filter.</p>
        </div>
      </div>
      <div className="card">
        <div className="card-header"><span className="card-title">Badges</span></div>
        <div style={{ padding: "16px 24px 20px" }}>
          <ChipEditor values={lists.badges} onChange={(badges) => setLists({ ...lists, badges })} placeholder="e.g. Limited" maxLength={40} label="badges" />
          <p className="form-hint" style={{ marginTop: 8 }}>The label in the corner of a product photo. &quot;New&quot; and &quot;Sale&quot; get their own colours.</p>
        </div>
      </div>
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
        <button className="btn btn-primary" onClick={save} disabled={!dirty || saving}>{saving ? "Saving…" : dirty ? "Save changes" : "Saved"}</button>
      </div>
    </>
  );
}
