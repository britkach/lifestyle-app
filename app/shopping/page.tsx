"use client";
import Link from "next/link";
import { useStore } from "@/components/Store";
import { buildShoppingList } from "@/lib/shopping";
import { recipes, fmtQty } from "@/lib/recipes";
import SelectControls from "@/components/SelectControls";
export default function Shopping() {
  const { selections, checked, toggleChecked, clearChecked, clearAll } = useStore();
  const items = buildShoppingList(selections);
  const selected = recipes.filter((r) => r.id in selections);
  const groups = Array.from(new Set(items.map((i) => i.group)));
  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4"><h1 className="text-2xl font-bold">Shopping list</h1><Link href="/plan" className="rounded-full bg-orange-100 text-accent px-3 py-1.5 text-sm font-medium">Cooking plan{selected.length>0?` (${selected.length})`:""}</Link></div>
      {selected.length === 0 ? (
        <p className="text-stone-600">Nothing selected yet. <Link href="/recipes" className="text-accent font-medium">Pick recipes from the library →</Link></p>
      ) : (<>
        <div className="space-y-2 mb-6">
          {selected.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white border border-stone-200 px-4 py-3">
              <Link href={`/recipes/${r.id}`} className="font-medium hover:text-accent">{r.title}</Link>
              <SelectControls id={r.id} />
            </div>
          ))}
        </div>
        <div className="flex gap-2 mb-4">
          <button onClick={clearChecked} className="rounded-full border border-stone-300 bg-white px-3 py-1.5 text-sm">Uncheck all</button>
          <button onClick={clearAll} className="rounded-full border border-red-200 bg-white px-3 py-1.5 text-sm text-red-700">Clear list</button>
          <span className="ml-auto text-sm text-stone-500 self-center">{checked.filter((k) => items.some((i) => i.key === k)).length}/{items.length} got</span>
        </div>
        {groups.map((g) => (
          <section key={g} className="mb-5">
            <h2 className="font-semibold mb-2">{g}</h2>
            <ul className="rounded-2xl bg-white border border-stone-200 divide-y divide-stone-100">
              {items.filter((i) => i.group === g).map((i) => {
                const done = checked.includes(i.key);
                return (
                  <li key={i.key}>
                    <label className="flex items-start gap-3 px-4 py-2.5 cursor-pointer">
                      <input type="checkbox" checked={done} onChange={() => toggleChecked(i.key)} className="mt-1 h-4 w-4 accent-orange-700" />
                      <span className={done ? "line-through text-stone-400" : ""}>
                        {i.quantity != null && <strong>{fmtQty(i.quantity)}{i.unit ? " " + i.unit : ""} </strong>}{i.item}
                        <span className="block text-xs text-stone-400">{i.from.join(" · ")}</span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </>)}
    </div>
  );
}
