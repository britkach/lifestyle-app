"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  LabPanel, MARKER_TEMPLATES, Marker, newId, todayISO, usePanels,
} from "@/lib/lifestyle";

const input = "rounded-xl border border-stone-300 bg-white px-3 py-2 w-full";
const smallInput = "rounded-lg border border-stone-300 bg-white px-2 py-1.5 w-full";
const label = "block text-sm font-medium mb-1";

const numOrNull = (v: string) => {
  const n = parseFloat(v);
  return v.trim() === "" || Number.isNaN(n) ? null : n;
};

function blankMarker(): Marker {
  return { id: newId(), name: "", value: null, unit: "", refLow: null, refHigh: null };
}

export default function BloodPanelForm({ existing }: { existing?: LabPanel }) {
  const router = useRouter();
  const { save } = usePanels();
  const [date, setDate] = useState(existing?.date ?? todayISO());
  const [lab, setLab] = useState(existing?.lab ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [markers, setMarkers] = useState<Marker[]>(
    existing?.markers.length ? existing.markers : [blankMarker()]
  );
  const [error, setError] = useState("");

  const patch = (id: string, p: Partial<Marker>) =>
    setMarkers((prev) => prev.map((m) => (m.id === id ? { ...m, ...p } : m)));

  function addTemplate(name: string) {
    const t = MARKER_TEMPLATES.find((x) => x.name === name);
    if (!t) return;
    setMarkers((prev) => {
      // Replace a single untouched blank row instead of stacking under it.
      const base = prev.length === 1 && !prev[0].name.trim() && prev[0].value == null ? [] : prev;
      if (base.some((m) => m.name.trim().toLowerCase() === t.name.toLowerCase())) return prev;
      return [...base, { ...t, id: newId(), value: null }];
    });
  }

  function onSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    const cleaned = markers
      .map((m) => ({ ...m, name: m.name.trim(), unit: m.unit.trim() }))
      .filter((m) => m.name !== "");
    if (!date) return setError("Pick the panel date.");
    if (cleaned.length === 0) return setError("Add at least one marker with a name.");
    if (cleaned.some((m) => m.value == null)) return setError("Every marker needs a value (remove rows you don't have).");
    const now = new Date().toISOString();
    const panel: LabPanel = {
      id: existing?.id ?? newId(),
      date, lab: lab.trim(), notes: notes.trim(), markers: cleaned,
      createdAt: existing?.createdAt ?? now, updatedAt: now,
    };
    save(panel);
    router.push(`/blood-work/${panel.id}`);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={label} htmlFor="b-date">Panel date</label>
          <input id="b-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={input} required />
        </div>
        <div>
          <label className={label} htmlFor="b-lab">Lab (optional)</label>
          <input id="b-lab" value={lab} onChange={(e) => setLab(e.target.value)}
            placeholder="e.g. Quest, LabCorp" className={input} />
        </div>
      </div>

      <div>
        <label className={label} htmlFor="b-template">Add a common marker</label>
        <select id="b-template" value="" className={input}
          onChange={(e) => { if (e.target.value) addTemplate(e.target.value); }}>
          <option value="">Choose a marker template…</option>
          {MARKER_TEMPLATES.map((t) => <option key={t.name} value={t.name}>{t.name}</option>)}
        </select>
        <p className="text-xs text-stone-500 mt-1">
          Template units and reference ranges are editable defaults only — match the
          range printed on your lab report. Not medical advice.
        </p>
      </div>

      <div className="space-y-3">
        {markers.map((m, i) => (
          <fieldset key={m.id} className="rounded-2xl bg-white border border-stone-200 p-4">
            <div className="flex items-end gap-3">
              <div className="flex-1">
                <label className={label} htmlFor={`m-name-${m.id}`}>Marker {i + 1}</label>
                <input id={`m-name-${m.id}`} value={m.name} className={input}
                  placeholder="e.g. LDL cholesterol"
                  onChange={(e) => patch(m.id, { name: e.target.value })} />
              </div>
              {markers.length > 1 && (
                <button type="button" onClick={() => setMarkers((prev) => prev.filter((x) => x.id !== m.id))}
                  className="rounded-full border border-red-200 px-3 py-2 text-sm text-red-700">
                  Remove
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3">
              <div>
                <label className={label} htmlFor={`m-value-${m.id}`}>Value</label>
                <input id={`m-value-${m.id}`} type="number" step="any" inputMode="decimal"
                  value={m.value ?? ""} className={smallInput}
                  onChange={(e) => patch(m.id, { value: numOrNull(e.target.value) })} />
              </div>
              <div>
                <label className={label} htmlFor={`m-unit-${m.id}`}>Unit</label>
                <input id={`m-unit-${m.id}`} value={m.unit} className={smallInput}
                  placeholder="mg/dL"
                  onChange={(e) => patch(m.id, { unit: e.target.value })} />
              </div>
              <div>
                <label className={label} htmlFor={`m-low-${m.id}`}>Ref low</label>
                <input id={`m-low-${m.id}`} type="number" step="any" inputMode="decimal"
                  value={m.refLow ?? ""} className={smallInput}
                  onChange={(e) => patch(m.id, { refLow: numOrNull(e.target.value) })} />
              </div>
              <div>
                <label className={label} htmlFor={`m-high-${m.id}`}>Ref high</label>
                <input id={`m-high-${m.id}`} type="number" step="any" inputMode="decimal"
                  value={m.refHigh ?? ""} className={smallInput}
                  onChange={(e) => patch(m.id, { refHigh: numOrNull(e.target.value) })} />
              </div>
            </div>
          </fieldset>
        ))}
        <button type="button" onClick={() => setMarkers((prev) => [...prev, blankMarker()])}
          className="rounded-full bg-orange-100 text-accent px-4 py-2 text-sm font-medium">
          + Add marker
        </button>
      </div>

      <div>
        <label className={label} htmlFor="b-notes">Notes</label>
        <textarea id="b-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3}
          placeholder="Fasting, supplements, anything relevant…" className={input} />
      </div>

      {error && <p role="alert" className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-800">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className="rounded-full bg-accent text-white px-5 py-2.5 font-medium">
          {existing ? "Save changes" : "Add panel"}
        </button>
        <button type="button" onClick={() => router.push(existing ? `/blood-work/${existing.id}` : "/blood-work")}
          className="rounded-full border border-stone-300 bg-white px-5 py-2.5 font-medium">
          Cancel
        </button>
      </div>
    </form>
  );
}
