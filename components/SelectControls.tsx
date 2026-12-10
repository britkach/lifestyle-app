"use client";
import { useStore } from "./Store";
export default function SelectControls({ id }: { id: string }) {
  const { selections, toggleSelect, setMultiplier } = useStore();
  const selected = id in selections;
  return (
    <div className="flex items-center gap-2">
      <button onClick={() => toggleSelect(id)} aria-pressed={selected}
        className={`rounded-full px-3 py-1.5 text-sm font-medium ${selected ? "bg-accent text-white" : "bg-orange-100 text-accent"}`}>
        {selected ? "✓ On list" : "+ Shopping list"}
      </button>
      {selected && (
        <select aria-label="Servings multiplier" value={selections[id]}
          onChange={(e) => setMultiplier(id, Number(e.target.value))}
          className="rounded-full border border-stone-300 bg-white px-2 py-1.5 text-sm">
          {[0.5, 1, 1.5, 2, 3].map((m) => <option key={m} value={m}>{m}×</option>)}
        </select>
      )}
    </div>
  );
}
