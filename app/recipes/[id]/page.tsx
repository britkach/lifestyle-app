"use client";
import { useState } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getRecipe, fmtQty } from "@/lib/recipes";
import SelectControls from "@/components/SelectControls";
import { analyzeRecipe } from "@/lib/cooking-plan";
export default function RecipePage({ params }: { params: { id: string } }) {
  const r = getRecipe(params.id);
  const [step, setStep] = useState(0);
  const parsed = r ? analyzeRecipe(r).steps : [];
  if (!r) notFound();
  return (
    <div className="max-w-2xl mx-auto">
      <Link href="/recipes" className="text-sm text-accent">← Recipes</Link>
      <h1 className="text-2xl font-bold mt-2">{r.title}</h1>
      <p className="text-stone-600 mt-1 capitalize">{r.category} · {r.platform} · by {r.author}
        {r.servings && <> · Serves {r.servings}</>}</p>
      <div className="flex flex-wrap items-center gap-3 mt-4">
        <SelectControls id={r.id} />
        <a href={r.sourceUrl} target="_blank" rel="noreferrer" className="text-sm font-medium text-accent underline">Original post ↗</a>
      </div>
      {r.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={r.image} alt={r.title}
          className="mt-4 h-64 w-full rounded-2xl object-cover border border-stone-200"
          onError={(e) => { e.currentTarget.style.display = "none"; }} />
      )}
      {r.notes && <p className="mt-4 rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm">{r.notes}</p>}
      <h2 className="text-lg font-semibold mt-6 mb-2">Ingredients</h2>
      <ul className="rounded-2xl bg-white border border-stone-200 divide-y divide-stone-100">
        {r.ingredients.map((i, k) => (
          <li key={k} className="px-4 py-2 text-sm">
            {i.quantity != null && <strong>{fmtQty(i.quantity)}{i.unit ? " " + i.unit : ""} </strong>}
            {i.item}{i.note && <span className="text-stone-500"> — {i.note}</span>}
          </li>
        ))}
      </ul>
      <h2 className="text-lg font-semibold mt-6 mb-2">Cook step by step</h2>
      <div className="rounded-2xl bg-white border border-stone-200 p-5">
        <p className="text-xs font-medium text-stone-500 mb-2">STEP {step + 1} OF {r.steps.length}</p>
        <div className="h-2 rounded-full bg-stone-100 mb-4" role="progressbar" aria-valuenow={step + 1} aria-valuemax={r.steps.length}>
          <div className="h-2 rounded-full bg-accent transition-all" style={{ width: `${((step + 1) / r.steps.length) * 100}%` }} />
        </div>
        <p className="text-lg leading-relaxed min-h-20">{r.steps[step]}</p>
        <div className="flex flex-wrap gap-2 mt-2">
          <span className="rounded-full bg-stone-100 text-stone-600 px-2 py-0.5 text-xs font-medium">⏱ {parsed[step]?.durationLabel}</span>
          {parsed[step]?.tempF != null && (
            <span className="rounded-full bg-orange-50 text-accent px-2 py-0.5 text-xs font-medium">{parsed[step].tempF}°F</span>
          )}
        </div>
        {parsed[step]?.amounts.length > 0 && (
          <p className="mt-2 text-sm font-medium text-stone-700">{parsed[step].amounts.join(" · ")}</p>
        )}
        {parsed[step]?.tip && (
          <p className="mt-1 text-xs italic text-stone-400">{parsed[step].tip}</p>
        )}
        <div className="flex justify-between mt-4">
          <button disabled={step === 0} onClick={() => setStep(step - 1)}
            className="rounded-full border border-stone-300 px-4 py-2 text-sm font-medium disabled:opacity-40">← Prev</button>
          {step < r.steps.length - 1
            ? <button onClick={() => setStep(step + 1)} className="rounded-full bg-accent text-white px-4 py-2 text-sm font-medium">Next →</button>
            : <span className="rounded-full bg-green-100 text-green-800 px-4 py-2 text-sm font-medium">Done — enjoy! 🎉</span>}
        </div>
      </div>
      <ol className="mt-4 space-y-1 text-sm text-stone-600 list-decimal list-inside">
        {r.steps.map((s, k) => (
          <li key={k} className={k === step ? "text-ink font-medium" : ""}>
            {s}{" "}
            <span className="text-xs text-stone-400">
              ⏱ {parsed[k]?.durationLabel}
              {parsed[k]?.tempF != null ? ` · ${parsed[k].tempF}°F` : ""}
            </span>
            {parsed[k]?.amounts.length > 0 && (
              <span className="block text-xs font-medium text-stone-500">{parsed[k].amounts.join(" · ")}</span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
