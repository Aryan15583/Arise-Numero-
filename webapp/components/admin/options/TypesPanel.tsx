"use client";

import { useEffect, useState } from "react";
import { adminFetchJson } from "@/lib/admin-api";
import type { AdminToast } from "./types";

type ProductType = {
  slug: string;
  name: string;
  singular: string;
  description: string | null;
  beaded: boolean;
  sortOrder: number;
  active: boolean;
  productCount: number;
};

const EMPTY = { slug: "", name: "", singular: "", description: "", beaded: false, active: true };

// Product Options → Types: what kind of item a product is (Bracelets,
// Pendants…). Each type is a section of the shop with its own page.
export function TypesPanel({ showToast }: { showToast: AdminToast }) {
  const [types, setTypes] = useState<ProductType[]>([]);
  const [editing, setEditing] = useState<string | null>(null); // slug being edited, "" = new
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  function load() {
    adminFetchJson<ProductType[]>("/api/admin/product-types").then(setTypes).catch(() => {});
  }
  useEffect(load, []);

  function openAdd() {
    setEditing("");
    setForm(EMPTY);
  }

  function openEdit(t: ProductType) {
    setEditing(t.slug);
    setForm({ slug: t.slug, name: t.name, singular: t.singular, description: t.description || "", beaded: t.beaded, active: t.active });
  }

  async function save() {
    const slug = (form.slug || form.name).trim().toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (!form.name.trim() || !form.singular.trim() || !slug) {
      showToast("Name and singular name are required.", "error");
      return;
    }
    setSaving(true);
    try {
      const body = { name: form.name, singular: form.singular, description: form.description, beaded: form.beaded, active: form.active };
      if (editing) {
        await adminFetchJson(`/api/admin/product-types/${editing}`, { method: "PUT", body: JSON.stringify(body) });
        showToast(`"${form.name}" updated.`);
      } else {
        await adminFetchJson("/api/admin/product-types", { method: "POST", body: JSON.stringify({ ...body, slug }) });
        showToast(`"${form.name}" added.`);
      }
      setEditing(null);
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save type.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function move(t: ProductType, dir: -1 | 1) {
    const i = types.findIndex((x) => x.slug === t.slug);
    const other = types[i + dir];
    if (!other) return;
    try {
      // Swap positions; fall back to list order if two share a number.
      const a = t.sortOrder === other.sortOrder ? i : t.sortOrder;
      const b = t.sortOrder === other.sortOrder ? i + dir : other.sortOrder;
      await Promise.all([
        adminFetchJson(`/api/admin/product-types/${t.slug}`, { method: "PUT", body: JSON.stringify({ sortOrder: b }) }),
        adminFetchJson(`/api/admin/product-types/${other.slug}`, { method: "PUT", body: JSON.stringify({ sortOrder: a }) }),
      ]);
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not reorder.", "error");
    }
  }

  async function remove(t: ProductType) {
    if (!confirm(`Delete the type "${t.name}"?`)) return;
    try {
      await adminFetchJson(`/api/admin/product-types/${t.slug}`, { method: "DELETE" });
      showToast(`"${t.name}" deleted.`);
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not delete type.", "error");
    }
  }

  const autoSlug = form.name.trim().toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  return (
    <>
      <div className="page-header">
        <p className="options-intro">What kind of item a product is. Each type is a section of the shop (filter, home page tile, phone menu) with its own page. The order here is the order shoppers see.</p>
        <button className="btn btn-primary" onClick={openAdd}>+ Add Type</button>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Order</th><th>Name</th><th>Shop link</th><th>Beaded</th><th>Products</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {types.map((t, i) => (
                <tr key={t.slug}>
                  <td>
                    <div style={{ display: "flex", gap: 4 }}>
                      <button className="btn btn-sm btn-ghost" aria-label={`Move ${t.name} up`} disabled={i === 0} onClick={() => move(t, -1)}>↑</button>
                      <button className="btn btn-sm btn-ghost" aria-label={`Move ${t.name} down`} disabled={i === types.length - 1} onClick={() => move(t, 1)}>↓</button>
                    </div>
                  </td>
                  <td><strong>{t.name}</strong><br /><small style={{ color: "var(--text-muted)" }}>One: {t.singular}</small></td>
                  <td><code>/shop?type={t.slug}</code></td>
                  <td>{t.beaded ? "Yes" : "—"}</td>
                  <td>{t.productCount}</td>
                  <td>{t.active ? <span className="badge badge-active">Active</span> : <span className="badge badge-inactive">Hidden</span>}</td>
                  <td>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button className="btn btn-sm btn-outline" onClick={() => openEdit(t)}>Edit</button>
                      <button className="btn btn-sm btn-danger" onClick={() => remove(t)} disabled={t.productCount > 0} title={t.productCount > 0 ? "Products use this type. Move them first, or hide the type." : undefined}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {editing !== null && (
        <div className="modal-overlay open" onClick={(e) => e.target === e.currentTarget && setEditing(null)}>
          <div className="modal" style={{ maxWidth: 480 }}>
            <div className="modal-header">
              <span className="modal-title">{editing ? "Edit Type" : "Add Type"}</span>
              <button className="modal-close" onClick={() => setEditing(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="type-name">Name (plural) *</label>
                  <input id="type-name" className="form-input" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Earrings" />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="type-singular">One item *</label>
                  <input id="type-singular" className="form-input" value={form.singular} onChange={(e) => setForm((f) => ({ ...f, singular: e.target.value }))} placeholder="e.g. Earring" />
                </div>
                <div className="form-group form-full">
                  <label className="form-label" htmlFor="type-slug">Shop link</label>
                  <input id="type-slug" className="form-input" value={editing || form.slug} disabled={!!editing} onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))} placeholder={autoSlug || "earrings"} />
                  <span className="form-hint">{editing ? "Fixed once created (it's in links and on every product)." : `Leave blank to use "${autoSlug || "…"}". Lowercase and hyphens only.`}</span>
                </div>
                <div className="form-group form-full">
                  <label className="form-label" htmlFor="type-desc">Description</label>
                  <textarea id="type-desc" className="form-input" rows={2} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} placeholder="Shown at the top of this type's shop page." />
                </div>
                <div className="form-group">
                  <label className="form-label">Beaded</label>
                  <div className="toggle-wrap">
                    <button type="button" className={`toggle ${form.beaded ? "on" : ""}`} aria-pressed={form.beaded} aria-label="Beaded" onClick={() => setForm((f) => ({ ...f, beaded: !f.beaded }))} />
                    <span className="toggle-label">{form.beaded ? "Shows bead size" : "No bead size"}</span>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Status</label>
                  <div className="toggle-wrap">
                    <button type="button" className={`toggle ${form.active ? "on" : ""}`} aria-pressed={form.active} aria-label="Active" onClick={() => setForm((f) => ({ ...f, active: !f.active }))} />
                    <span className="toggle-label">{form.active ? "Active" : "Hidden"}</span>
                  </div>
                  {!form.active && <span className="form-hint">Hidden from the shop filter, home page and menu. Its products still show under All.</span>}
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save Type"}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
