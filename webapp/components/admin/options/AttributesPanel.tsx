"use client";

import { useEffect, useState } from "react";
import { adminFetchJson } from "@/lib/admin-api";
import { ChipEditor } from "./ChipEditor";
import type { AdminToast } from "./types";

type Attribute = { id: string; name: string; options: string[]; sortOrder: number; active: boolean };

const EMPTY = { name: "", options: [] as string[], active: true };

// Product Options → Extra details: fields the admin invents (Chakra, Zodiac
// sign, Weight…). Each one appears in the product form; whatever is filled in
// shows in that product's Specifications on the shop.
export function AttributesPanel({ showToast }: { showToast: AdminToast }) {
  const [attrs, setAttrs] = useState<Attribute[]>([]);
  const [editing, setEditing] = useState<string | null>(null); // id, "" = new
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  function load() {
    adminFetchJson<Attribute[]>("/api/admin/product-attributes").then(setAttrs).catch(() => {});
  }
  useEffect(load, []);

  function openAdd() {
    setEditing("");
    setForm(EMPTY);
  }

  function openEdit(a: Attribute) {
    setEditing(a.id);
    setForm({ name: a.name, options: a.options, active: a.active });
  }

  async function save() {
    if (!form.name.trim()) {
      showToast("Give the detail a name.", "error");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await adminFetchJson(`/api/admin/product-attributes/${editing}`, { method: "PUT", body: JSON.stringify(form) });
        showToast(`"${form.name}" updated.`);
      } else {
        await adminFetchJson("/api/admin/product-attributes", { method: "POST", body: JSON.stringify(form) });
        showToast(`"${form.name}" added. Fill it in from Products → Edit.`);
      }
      setEditing(null);
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function move(a: Attribute, dir: -1 | 1) {
    const i = attrs.findIndex((x) => x.id === a.id);
    const other = attrs[i + dir];
    if (!other) return;
    try {
      const x = a.sortOrder === other.sortOrder ? i : a.sortOrder;
      const y = a.sortOrder === other.sortOrder ? i + dir : other.sortOrder;
      await Promise.all([
        adminFetchJson(`/api/admin/product-attributes/${a.id}`, { method: "PUT", body: JSON.stringify({ sortOrder: y }) }),
        adminFetchJson(`/api/admin/product-attributes/${other.id}`, { method: "PUT", body: JSON.stringify({ sortOrder: x }) }),
      ]);
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not reorder.", "error");
    }
  }

  async function remove(a: Attribute) {
    if (!confirm(`Delete "${a.name}"? It disappears from every product page and from the product form.`)) return;
    try {
      await adminFetchJson(`/api/admin/product-attributes/${a.id}`, { method: "DELETE" });
      showToast(`"${a.name}" deleted.`);
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not delete.", "error");
    }
  }

  return (
    <>
      <div className="page-header">
        <p className="options-intro">Your own fields for products, such as Chakra, Zodiac sign, Weight or Size. Each one appears in the product form; when you fill it in, it shows in that product&apos;s Specifications on the shop.</p>
        <button className="btn btn-primary" onClick={openAdd}>+ Add Extra Detail</button>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Order</th><th>Name</th><th>Choices</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {attrs.length === 0 ? (
                <tr><td colSpan={5}><div className="empty-state"><div className="empty-icon">📝</div><div className="empty-title">No extra details yet</div><div className="empty-desc">Add one, e.g. &quot;Chakra&quot; with choices Crown, Heart, Root…</div></div></td></tr>
              ) : (
                attrs.map((a, i) => (
                  <tr key={a.id}>
                    <td>
                      <div style={{ display: "flex", gap: 4 }}>
                        <button className="btn btn-sm btn-ghost" aria-label={`Move ${a.name} up`} disabled={i === 0} onClick={() => move(a, -1)}>↑</button>
                        <button className="btn btn-sm btn-ghost" aria-label={`Move ${a.name} down`} disabled={i === attrs.length - 1} onClick={() => move(a, 1)}>↓</button>
                      </div>
                    </td>
                    <td><strong>{a.name}</strong></td>
                    <td>{a.options.length ? a.options.join(", ") : <span style={{ color: "var(--text-muted)" }}>Any text</span>}</td>
                    <td>{a.active ? <span className="badge badge-active">Active</span> : <span className="badge badge-inactive">Hidden</span>}</td>
                    <td>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button className="btn btn-sm btn-outline" onClick={() => openEdit(a)}>Edit</button>
                        <button className="btn btn-sm btn-danger" onClick={() => remove(a)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {editing !== null && (
        <div className="modal-overlay open" onClick={(e) => e.target === e.currentTarget && setEditing(null)}>
          <div className="modal" style={{ maxWidth: 500 }}>
            <div className="modal-header">
              <span className="modal-title">{editing ? "Edit Extra Detail" : "Add Extra Detail"}</span>
              <button className="modal-close" onClick={() => setEditing(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-grid" style={{ gridTemplateColumns: "1fr" }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="attr-name">Name *</label>
                  <input id="attr-name" className="form-input" value={form.name} maxLength={60} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Chakra" />
                  <span className="form-hint">Shown as the label on the product page. Naming it like a built-in row (Origin, Packaging, Wrist Size, Fit) replaces that row.</span>
                </div>
                <div className="form-group">
                  <label className="form-label">Choices</label>
                  <ChipEditor values={form.options} onChange={(options) => setForm((f) => ({ ...f, options }))} placeholder="e.g. Crown, Heart, Root" label="choices" />
                  <span className="form-hint">With choices, the product form shows a dropdown. Leave empty to type any text per product.</span>
                </div>
                <div className="form-group">
                  <label className="form-label">Status</label>
                  <div className="toggle-wrap">
                    <button type="button" className={`toggle ${form.active ? "on" : ""}`} aria-pressed={form.active} aria-label="Active" onClick={() => setForm((f) => ({ ...f, active: !f.active }))} />
                    <span className="toggle-label">{form.active ? "Active" : "Hidden (kept on products, not shown)"}</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
