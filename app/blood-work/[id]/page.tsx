"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import BloodPanelForm from "@/components/BloodPanelForm";
import { fmtDate, isOutOfRange, usePanels } from "@/lib/lifestyle";

function refText(low: number | null, high: number | null): string {
  if (low != null && high != null) return `${low}–${high}`;
  if (high != null) return `< ${high}`;
  if (low != null) return `> ${low}`;
  return "—";
}

export default function PanelDetail({ params }: { params: { id: string } }) {
  const router = useRouter();
  const { panels, ready, remove } = usePanels();
  const [editing, setEditing] = useState(false);
  const p = panels.find((x) => x.id === params.id);

  if (!ready) return <p className="text-stone-500">Loading…</p>;
  if (!p) {
    return (
      <div className="max-w-2xl mx-auto">
        <Link href="/blood-work" className="text-sm text-accent">← Blood Work</Link>
        <p className="mt-4 text-stone-600">That panel isn&apos;t in this browser&apos;s data.</p>
      </div>
    );
  }

  if (editing) {
    return (
      <div className="max-w-2xl mx-auto">
        <button type="button" onClick={() => setEditing(false)} className="text-sm text-accent">← Back to panel</button>
        <h1 className="text-2xl font-bold mt-2 mb-4">Edit lab panel</h1>
        <BloodPanelForm existing={p} />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <Link href="/blood-work" className="text-sm text-accent">← Blood Work</Link>
      <h1 className="text-2xl font-bold mt-2">Panel — {fmtDate(p.date)}</h1>
      {p.lab && <p className="text-stone-600 mt-1">{p.lab}</p>}

      <p className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm mt-4">
        Personal tracking only — not medical advice. Stored only in this browser
        until Supabase owner-only storage is set up.
      </p>

      <ul className="rounded-2xl bg-white border border-stone-200 divide-y divide-stone-100 mt-5">
        {p.markers.map((m) => {
          const out = isOutOfRange(m);
          return (
            <li key={m.id} className="px-4 py-3 flex flex-wrap items-center gap-2">
              <span className="font-medium">{m.name}</span>
              {out && <span className="rounded-full bg-red-100 text-red-800 px-2 py-0.5 text-xs font-medium">Out of range</span>}
              <span className={`ml-auto ${out ? "text-red-700 font-semibold" : ""}`}>
                {m.value ?? "—"}{m.unit ? ` ${m.unit}` : ""}
              </span>
              <span className="text-sm text-stone-500 w-full sm:w-auto">
                ref {refText(m.refLow, m.refHigh)}{m.unit ? ` ${m.unit}` : ""}
              </span>
            </li>
          );
        })}
      </ul>

      {p.notes && (
        <section className="rounded-2xl bg-white border border-stone-200 p-4 mt-3">
          <h2 className="font-semibold mb-1">Notes</h2>
          <p className="text-sm text-stone-700 whitespace-pre-wrap">{p.notes}</p>
        </section>
      )}

      <div className="flex gap-2 mt-6">
        <button type="button" onClick={() => setEditing(true)}
          className="rounded-full bg-accent text-white px-4 py-2 font-medium">Edit</button>
        <button type="button"
          onClick={() => {
            if (window.confirm("Delete this lab panel? This can't be undone.")) {
              remove(p.id);
              router.push("/blood-work");
            }
          }}
          className="rounded-full border border-red-200 bg-white px-4 py-2 font-medium text-red-700">
          Delete
        </button>
      </div>
    </div>
  );
}
