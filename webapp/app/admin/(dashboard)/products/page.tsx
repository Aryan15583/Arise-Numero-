"use client";

import { useEffect, useState } from "react";
import { adminFetchJson } from "@/lib/admin-api";
import { useAdminToast } from "@/components/admin/useAdminToast";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { ProductImageManager } from "@/components/admin/ProductImageManager";
import type { ProductDTO } from "@/lib/types";
import { AllCurrencies, CurrencyMenu, useAdminCurrency } from "@/components/admin/AdminCurrency";
import { SelectAllCell, SelectCell, useBulkDelete } from "@/components/admin/BulkDelete";

const PAGE_SIZE = 20;

type Category = { slug: string; name: string };
// Managed in Admin → Product Options.
type TypeOption = { slug: string; name: string; beaded: boolean; active: boolean };
type Attribute = { id: string; name: string; options: string[]; active: boolean };
type OptionLists = { beadSizes: string[]; badges: string[] };

/** The managed choices, plus the product's current value if it's no longer in the list. */
function withCurrent(list: string[], current: string): string[] {
  return current && !list.includes(current) ? [...list, current] : list;
}

type FormState = {
  id: string;
  name: string;
  category: string;
  productType: string;
  beadSize: string;
  // Prices are stored in USD. The form shows and accepts them in the admin's
  // chosen currency (₹ by default); priceUsd follows whatever is typed, and an
  // untouched price keeps its exact stored value.
  priceUsd: string;
  originalPriceUsd: string;
  priceText: string;
  originalText: string;
  entryCurrency: string;
  stock: string;
  lowStockThreshold: string;
  badge: string;
  attributes: Record<string, string>; // extra details: attribute id → value
  // Read-only: shown in the dialog, derived from approved reviews.
  ratingSummary: string;
  material: string;
  description: string;
  images: string[]; // first = main image
  active: boolean;
  featured: boolean;
};

function emptyForm(defaultCategory: string, defaultType = "bracelets"): FormState {
  return {
    id: "",
    name: "",
    category: defaultCategory,
    productType: defaultType,
    beadSize: "8mm",
    priceUsd: "",
    originalPriceUsd: "",
    priceText: "",
    originalText: "",
    entryCurrency: "USD",
    stock: "",
    lowStockThreshold: "5",
    badge: "",
    attributes: {},
    ratingSummary: "No approved reviews yet",
    material: "",
    description: "",
    images: [],
    active: true,
    featured: false,
  };
}

export default function AdminProductsPage() {
  const { showToast, ToastEl } = useAdminToast();
  const { money, currency, rateOf } = useAdminCurrency();
  const toText = (usd: number) => String(Math.round(usd * rateOf(currency) * 100) / 100);
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [categories, setCategories] = useState<Category[]>([]);
  const [types, setTypes] = useState<TypeOption[]>([]);
  const [attributes, setAttributes] = useState<Attribute[]>([]);
  const [lists, setLists] = useState<OptionLists>({ beadSizes: [], badges: [] });
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm(""));
  const [saving, setSaving] = useState(false);

  function load() {
    const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
    if (search) params.set("search", search);
    if (categoryFilter) params.set("category", categoryFilter);
    if (typeFilter) params.set("productType", typeFilter);
    adminFetchJson<{ items: ProductDTO[]; total: number }>(`/api/admin/products?${params}`)
      .then((d) => {
        setProducts(d.items);
        setTotal(d.total);
      })
      .catch(() => {});
  }

  useEffect(load, [page, search, categoryFilter, typeFilter]);
  useEffect(() => {
    adminFetchJson<Category[]>("/api/admin/categories").then(setCategories).catch(() => {});
    adminFetchJson<TypeOption[]>("/api/admin/product-types").then(setTypes).catch(() => {});
    adminFetchJson<Attribute[]>("/api/admin/product-attributes").then(setAttributes).catch(() => {});
    adminFetchJson<OptionLists>("/api/admin/option-lists").then(setLists).catch(() => {});
  }, []);
  const typeName = (slug: string) => types.find((t) => t.slug === slug)?.name || slug;

  // Debounce the free-text search so we're not hitting the API on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      setSearch(searchInput);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  function openAdd() {
    setEditingId(null);
    const firstType = types.find((t) => t.active) ?? types[0];
    setForm({ ...emptyForm(categories[0]?.slug || "", firstType?.slug), entryCurrency: currency });
    setModalOpen(true);
  }

  function openEdit(p: ProductDTO) {
    setEditingId(p.id);
    setForm({
      id: p.id,
      name: p.name,
      category: p.category || categories[0]?.slug || "",
      productType: p.productType || "bracelets",
      beadSize: p.beadSize || "",
      priceUsd: String(p.priceUsd),
      originalPriceUsd: p.originalPriceUsd !== null ? String(p.originalPriceUsd) : "",
      priceText: p.priceUsd > 0 ? toText(p.priceUsd) : "",
      originalText: p.originalPriceUsd !== null ? toText(p.originalPriceUsd) : "",
      entryCurrency: currency,
      stock: String(p.stock),
      lowStockThreshold: String(p.lowStockThreshold),
      badge: p.badge || "",
      attributes: { ...p.attributes },
      ratingSummary: p.reviewCount > 0 ? `${p.rating} ★ from ${p.reviewCount} approved review${p.reviewCount === 1 ? "" : "s"}` : "No approved reviews yet",
      material: p.material || "",
      description: p.description || "",
      images: (p.images.length ? p.images : p.imageUrl ? [p.imageUrl] : []).slice(0, 4),
      active: p.active,
      featured: p.featured,
    });
    setModalOpen(true);
  }

  async function handleSave() {
    const id = form.id.trim().toLowerCase().replace(/\s+/g, "-");
    if (!id || !form.name.trim()) {
      showToast("Product name and ID are required.", "error");
      return;
    }

    const payload = {
      id,
      name: form.name.trim(),
      material: form.material.trim(),
      description: form.description.trim(),
      priceUsd: parseFloat(form.priceUsd) || 0,
      originalPriceUsd: form.originalPriceUsd ? parseFloat(form.originalPriceUsd) : null,
      category: form.category || null,
      productType: form.productType,
      beadSize: form.beadSize || null,
      stock: parseInt(form.stock, 10) || 0,
      lowStockThreshold: parseInt(form.lowStockThreshold, 10) || 5,
      images: form.images,
      badge: form.badge || null,
      attributes: form.attributes,
      active: form.active,
      featured: form.featured,
    };

    setSaving(true);
    try {
      if (editingId) {
        await adminFetchJson(`/api/admin/products/${editingId}`, { method: "PUT", body: JSON.stringify(payload) });
        showToast(`"${form.name}" updated successfully.`);
      } else {
        await adminFetchJson("/api/admin/products", { method: "POST", body: JSON.stringify(payload) });
        showToast(`"${form.name}" added successfully.`);
      }
      setModalOpen(false);
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save product.", "error");
    } finally {
      setSaving(false);
    }
  }


  async function handleQuickStock(p: ProductDTO) {
    const qty = prompt(`Update stock for "${p.name}"\nCurrent: ${p.stock}\n\nEnter new quantity:`, String(p.stock));
    if (qty === null) return;
    const newQty = parseInt(qty, 10);
    if (Number.isNaN(newQty) || newQty < 0) {
      showToast("Invalid quantity.", "error");
      return;
    }
    try {
      await adminFetchJson(`/api/admin/products/${p.id}/stock`, { method: "PUT", body: JSON.stringify({ stock: newQty }) });
      showToast(`Stock for "${p.name}" updated to ${newQty}.`);
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not update stock.", "error");
    }
  }

  const del = useBulkDelete({
    items: products,
    idOf: (p) => p.id,
    urlOf: (p) => `/api/admin/products/${p.id}`,
    noun: "product",
    onDone: load,
    showToast,
  });

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-title">Products</div>
          <div className="page-subtitle">Manage your crystal and jewellery catalogue</div>
        </div>
        <div className="page-actions">
          {del.bar}
          <CurrencyMenu />
          <button className="btn btn-primary" onClick={openAdd}>+ Add Product</button>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <span className="card-title">All Products</span>
          <div className="toolbar">
            <input type="text" className="search-input" placeholder="Search products…" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
            <select
              className="form-input"
              style={{ width: "auto", padding: "8px 12px" }}
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Stones</option>
              {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            </select>
            <select
              className="form-input"
              style={{ width: "auto", padding: "8px 12px" }}
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by product type"
            >
              <option value="">All Types</option>
              {types.map((t) => <option key={t.slug} value={t.slug}>{t.name}{t.active ? "" : " (hidden)"}</option>)}
            </select>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><SelectAllCell bulk={del.bulk} /><th>Image</th><th>Name</th><th>Type / Stone</th><th>Price <CurrencyMenu /></th><th>Stock</th><th>Status</th><th>Featured</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {products.length === 0 ? (
                <tr><td colSpan={8}><div className="empty-state"><div className="empty-icon">💎</div><div className="empty-title">No products found</div><div className="empty-desc">Add your first product using the button above.</div></div></td></tr>
              ) : (
                products.map((p) => {
                  const stockBadge = p.stock === 0
                    ? <span className="badge badge-out">Out</span>
                    : p.stock <= p.lowStockThreshold
                    ? <span className="badge badge-low">{p.stock} ⚠️</span>
                    : <span className="badge badge-active">{p.stock}</span>;
                  return (
                    <tr key={p.id}>
                      <SelectCell bulk={del.bulk} item={p} label={p.name} />
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <td><img src={p.imageUrl || "/assets/placeholder.svg"} className="product-thumb" alt={p.name} /></td>
                      <td><strong>{p.name}</strong><br /><small style={{ color: "var(--text-muted)" }}>{p.id}</small></td>
                      <td>{typeName(p.productType)}<br /><small style={{ color: "var(--text-muted)" }}>{categories.find((c) => c.slug === p.category)?.name || "—"}</small></td>
                      <td>
                        {p.priceUsd > 0 ? <span title={currency === "USD" ? undefined : `$${p.priceUsd.toFixed(2)} USD`}>{money(p.priceUsd)}</span> : <span className="badge badge-gold" title="No price yet — shown as Price on request and can't be ordered">On request</span>}
                        {p.originalPriceUsd && <><br /><small style={{ textDecoration: "line-through", color: "var(--text-muted)" }}>{money(p.originalPriceUsd)}</small></>}
                      </td>
                      <td>{stockBadge}</td>
                      <td>{p.active ? <span className="badge badge-active">Active</span> : <span className="badge badge-inactive">Hidden</span>}</td>
                      <td>{p.featured ? <span className="badge badge-gold">⭐ Featured</span> : <span style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}>No</span>}</td>
                      <td>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <button className="btn btn-sm btn-outline" onClick={() => openEdit(p)}>Edit</button>
                          <button className="btn btn-sm btn-ghost" onClick={() => handleQuickStock(p)}>Stock</button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <AdminPagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={setPage} />
      </div>

      {modalOpen && (
        <div className="modal-overlay open" onClick={(e) => e.target === e.currentTarget && setModalOpen(false)}>
          <div className="modal">
            <div className="modal-header">
              <span className="modal-title">{editingId ? "Edit Product" : "Add New Product"}</span>
              <button className="modal-close" onClick={() => setModalOpen(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Product Name *</label>
                  <input className="form-input" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Amethyst Serenity" />
                </div>
                <div className="form-group">
                  <label className="form-label">Product ID *</label>
                  <input className="form-input" value={form.id} disabled={!!editingId} onChange={(e) => setForm((f) => ({ ...f, id: e.target.value }))} placeholder="e.g. amethyst-8mm" />
                  <span className="form-hint">Lowercase, hyphens only. Used in cart.</span>
                </div>
                <div className="form-group">
                  <label className="form-label">Product Type *</label>
                  <select className="form-input" value={form.productType} onChange={(e) => setForm((f) => ({ ...f, productType: e.target.value }))}>
                    {withCurrent(types.map((t) => t.slug), form.productType).map((slug) => {
                      const t = types.find((x) => x.slug === slug);
                      return <option key={slug} value={slug}>{t ? `${t.name}${t.active ? "" : " (hidden)"}` : slug}</option>;
                    })}
                  </select>
                  <span className="form-hint">Decides which shop section it appears in. Manage types under Product Options.</span>
                </div>
                <div className="form-group">
                  <label className="form-label">Stone</label>
                  <select className="form-input" value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}>
                    <option value="">— None —</option>
                    {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                  </select>
                  <span className="form-hint">Manage stones under Product Options.</span>
                </div>
                <div className="form-group">
                  <label className="form-label">Bead Size</label>
                  <select className="form-input" value={form.beadSize} onChange={(e) => setForm((f) => ({ ...f, beadSize: e.target.value }))}>
                    {["", ...withCurrent(lists.beadSizes, form.beadSize)].map((s) => <option key={s} value={s}>{s || "— Not beaded —"}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Price ({form.entryCurrency}) *</label>
                  <input
                    type="number" step="0.01" min="0" className="form-input" value={form.priceText} placeholder={form.entryCurrency === "INR" ? "1499" : "24.99"}
                    onChange={(e) => {
                      const text = e.target.value;
                      setForm((f) => ({ ...f, priceText: text, priceUsd: text ? String(parseFloat(text) / rateOf(f.entryCurrency)) : "" }));
                    }}
                  />
                  {parseFloat(form.priceUsd) > 0 && <span className="form-hint">= <AllCurrencies usd={parseFloat(form.priceUsd)} /></span>}
                </div>
                <div className="form-group">
                  <label className="form-label">Original Price ({form.entryCurrency})</label>
                  <input
                    type="number" step="0.01" min="0" className="form-input" value={form.originalText} placeholder="Leave blank if no sale"
                    onChange={(e) => {
                      const text = e.target.value;
                      setForm((f) => ({ ...f, originalText: text, originalPriceUsd: text ? String(parseFloat(text) / rateOf(f.entryCurrency)) : "" }));
                    }}
                  />
                  {parseFloat(form.originalPriceUsd) > 0 && <span className="form-hint">= <AllCurrencies usd={parseFloat(form.originalPriceUsd)} /></span>}
                </div>
                <div className="form-group">
                  <label className="form-label">Stock Quantity *</label>
                  <input type="number" min="0" className="form-input" value={form.stock} onChange={(e) => setForm((f) => ({ ...f, stock: e.target.value }))} placeholder="10" />
                </div>
                <div className="form-group">
                  <label className="form-label">Low Stock Threshold</label>
                  <input type="number" min="0" className="form-input" value={form.lowStockThreshold} onChange={(e) => setForm((f) => ({ ...f, lowStockThreshold: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label className="form-label">Badge</label>
                  <select className="form-input" value={form.badge} onChange={(e) => setForm((f) => ({ ...f, badge: e.target.value }))}>
                    {["", ...withCurrent(lists.badges, form.badge)].map((b) => <option key={b} value={b}>{b || "None"}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Customer Rating</label>
                  <input className="form-input" value={form.ratingSummary} readOnly disabled title="Calculated automatically from approved reviews (Admin → Reviews)" />
                </div>
                <div className="form-group form-full">
                  <label className="form-label">Material Description *</label>
                  <input className="form-input" value={form.material} onChange={(e) => setForm((f) => ({ ...f, material: e.target.value }))} placeholder="e.g. Authentic 8mm Amethyst beads, elastic cord" />
                </div>
                <div className="form-group form-full">
                  <label className="form-label">Full Description</label>
                  <textarea className="form-input" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
                </div>
                <div className="form-group form-full">
                  <div className="form-section-title">Extra details</div>
                  <span className="form-hint">
                    {attributes.some((a) => a.active)
                      ? "Shown in the product page's Specifications. Leave blank to skip."
                      : "Add your own fields (e.g. Chakra, Zodiac sign, Weight) under Product Options → Extra details."}
                  </span>
                </div>
                {attributes.filter((a) => a.active).map((a) => {
                  const value = form.attributes[a.id] || "";
                  const set = (v: string) => setForm((f) => ({ ...f, attributes: { ...f.attributes, [a.id]: v } }));
                  return (
                    <div className="form-group" key={a.id}>
                      <label className="form-label" htmlFor={`attr-${a.id}`}>{a.name}</label>
                      {a.options.length ? (
                        <select id={`attr-${a.id}`} className="form-input" value={value} onChange={(e) => set(e.target.value)}>
                          {["", ...withCurrent(a.options, value)].map((o) => <option key={o} value={o}>{o || "— Not set —"}</option>)}
                        </select>
                      ) : (
                        <input id={`attr-${a.id}`} className="form-input" value={value} maxLength={300} onChange={(e) => set(e.target.value)} />
                      )}
                    </div>
                  );
                })}
                <div className="form-group form-full">
                  <label className="form-label">Product Images</label>
                  <ProductImageManager
                    images={form.images}
                    onChange={(update) => setForm((f) => ({ ...f, images: update(f.images) }))}
                    onError={(msg) => showToast(msg, "error")}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Active (visible on site)</label>
                  <div className="toggle-wrap">
                    <button type="button" className={`toggle ${form.active ? "on" : ""}`} onClick={() => setForm((f) => ({ ...f, active: !f.active }))} />
                    <span className="toggle-label">{form.active ? "Active" : "Hidden"}</span>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Featured (show on homepage)</label>
                  <div className="toggle-wrap">
                    <button type="button" className={`toggle ${form.featured ? "on" : ""}`} onClick={() => setForm((f) => ({ ...f, featured: !f.featured }))} />
                    <span className="toggle-label">{form.featured ? "Featured" : "Not featured"}</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setModalOpen(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSave} disabled={saving}>{saving ? "Saving…" : "Save Product"}</button>
            </div>
          </div>
        </div>
      )}

      {del.modal}
      {ToastEl}
    </>
  );
}
