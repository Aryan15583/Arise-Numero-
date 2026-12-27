"use client";

import { useState } from "react";

// Edits a short list of text values as removable chips plus an "add" box
// (bead sizes, badges, the choices of an extra detail).
export function ChipEditor({
  values,
  onChange,
  placeholder,
  maxLength = 100,
  label,
}: {
  values: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  maxLength?: number;
  label: string;
}) {
  const [draft, setDraft] = useState("");

  function add() {
    // Commas add several at once: "Crown, Heart, Root".
    const parts = draft.split(",").map((v) => v.trim()).filter(Boolean);
    const next = [...values];
    for (const p of parts) if (!next.some((v) => v.toLowerCase() === p.toLowerCase())) next.push(p.slice(0, maxLength));
    onChange(next);
    setDraft("");
  }

  return (
    <div>
      {values.length > 0 && (
        <ul className="chip-list" role="list" aria-label={label}>
          {values.map((v, i) => (
            <li key={v} className="chip">
              {v}
              <button type="button" aria-label={`Remove ${v}`} onClick={() => onChange(values.filter((_, j) => j !== i))}>×</button>
            </li>
          ))}
        </ul>
      )}
      <div className="chip-add">
        <input
          className="form-input"
          value={draft}
          placeholder={placeholder}
          aria-label={`Add to ${label}`}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className="btn btn-outline" onClick={add} disabled={!draft.trim()}>Add</button>
      </div>
    </div>
  );
}
