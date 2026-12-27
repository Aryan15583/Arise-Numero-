"use client";

import { useSyncExternalStore } from "react";
import { useAdminToast } from "@/components/admin/useAdminToast";
import { GemstonesPanel } from "@/components/admin/options/GemstonesPanel";
import { TypesPanel } from "@/components/admin/options/TypesPanel";
import { AttributesPanel } from "@/components/admin/options/AttributesPanel";
import { ListsPanel } from "@/components/admin/options/ListsPanel";

// Admin → Product Options: everything a product can be tagged with.
// (Kept at /admin/categories so old bookmarks still work.)
const TABS = [
  { id: "gemstones", label: "Gemstones" },
  { id: "types", label: "Types" },
  { id: "details", label: "Extra details" },
  { id: "lists", label: "Bead sizes & badges" },
] as const;
type TabId = (typeof TABS)[number]["id"];

function subscribeHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

export default function ProductOptionsPage() {
  const { showToast, ToastEl } = useAdminToast();
  // The tab lives in the URL (#types) so a reload or a shared link opens it.
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash.slice(1), () => "");
  const tab: TabId = TABS.find((t) => t.id === hash)?.id ?? "gemstones";
  function choose(id: TabId) {
    history.replaceState(null, "", `#${id}`);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-title">Product Options</div>
          <div className="page-subtitle">Gemstones, types and extra details you can give products</div>
        </div>
      </div>

      <div className="options-tabs" role="tablist" aria-label="Product options">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            className="options-tab"
            onClick={() => choose(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "gemstones" && <GemstonesPanel showToast={showToast} />}
        {tab === "types" && <TypesPanel showToast={showToast} />}
        {tab === "details" && <AttributesPanel showToast={showToast} />}
        {tab === "lists" && <ListsPanel showToast={showToast} />}
      </div>

      {ToastEl}
    </>
  );
}
