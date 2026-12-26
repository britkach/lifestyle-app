"use client";
import Link from "next/link";
import { useStore } from "@/components/Store";
import { recipes } from "@/lib/recipes";
import { buildCookingPlan, type TimelineEntry } from "@/lib/cooking-plan";
import SelectControls from "@/components/SelectControls";

const KIND_LABEL: Record<TimelineEntry["kind"], string> = {
  preheat: "Preheat",
  prep: "Prep",
  stovetop: "Stovetop",
  oven: "Oven",
  "oven-in": "Oven in",
  "oven-out": "Oven out",
  "temp-change": "Oven",
  finish: "Finish",
  serve: "Serve",
  note: "Note",
};

export default function Plan() {
  const { selections } = useStore();
  const selected = recipes
    .filter((r) => r.id in selections)
    .map((r) => ({ recipe: r, multiplier: selections[r.id] }));
  const plan = selected.length ? buildCookingPlan(selected) : null;

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h1 className="text-2xl font-bold">Cooking plan</h1>
        <Link href="/shopping" className="rounded-full bg-orange-100 text-accent px-3 py-1.5 text-sm font-medium">
          Shopping list{selected.length > 0 ? ` (${selected.length})` : ""}
        </Link>
      </div>
      {!plan ? (
        <p className="text-stone-600">
          Nothing selected yet. <Link href="/recipes" className="text-accent font-medium">Pick recipes from the library →</Link>{" "}
          and the plan will order them around the oven and stove.
        </p>
      ) : (
        <>
          <div className="space-y-2 mb-6">
            {plan.recipes.map((p) => (
              <div key={p.recipe.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white border border-stone-200 px-4 py-3">
                <div>
                  <Link href={`/recipes/${p.recipe.id}`} className="font-medium hover:text-accent">{p.recipe.title}</Link>
                  <p className="text-xs text-stone-500">
                    {p.ovenMinutes > 0
                      ? `Oven ${p.ovenTempF ?? "?"}°F · about ${Math.round(p.ovenMinutes)} min`
                      : "No oven — stovetop / prep"}
                    {p.multiplier !== 1 ? ` · ×${p.multiplier}` : ""}
                  </p>
                </div>
                <SelectControls id={p.recipe.id} />
              </div>
            ))}
          </div>

          {(plan.ovenGroups.length > 0 || plan.notes.length > 0) && (
            <section className="rounded-2xl bg-white border border-stone-200 p-4 mb-6">
              <h2 className="font-semibold mb-2">{plan.ovenGroups.length > 0 ? "Oven plan" : "Plan"}</h2>
              <ul className="space-y-1.5 text-sm text-stone-700">
                {plan.ovenGroups.map((g) => (
                  <li key={g.tempF}>
                    <strong className="text-accent">{g.tempF}°F</strong> for about {g.minutes} min —{" "}
                    {g.titles.join(" + ")}
                    {g.titles.length > 1 ? " (staggered to finish together)" : ""}
                  </li>
                ))}
              </ul>
              <p className="text-sm text-stone-500 mt-3">
                Total about {plan.totalMinutes} minutes, prep to serving
                {plan.estimated ? " (times are estimates where a recipe doesn't state them)" : ""}.
              </p>
              {plan.notes.map((n) => (
                <p key={n} className="text-sm text-stone-500 mt-1">{n}</p>
              ))}
            </section>
          )}

          <section className="mb-6">
            <h2 className="font-semibold mb-2">Timeline</h2>
            <ol className="rounded-2xl bg-white border border-stone-200 divide-y divide-stone-100">
              {plan.timeline.map((e, i) => (
                <li key={i} className="flex gap-3 px-4 py-3">
                  <span className="shrink-0 w-16 text-sm font-semibold text-accent">
                    {e.minute === 0 ? "Start" : `+${e.minute} min`}
                  </span>
                  <span className="text-sm">
                    <span className="rounded-full bg-orange-50 text-accent px-2 py-0.5 text-xs font-medium mr-2">
                      {KIND_LABEL[e.kind]}
                    </span>
                    {e.durationLabel && (
                      <span className="rounded-full bg-stone-100 text-stone-600 px-2 py-0.5 text-xs font-medium mr-2">
                        ⏱ {e.durationLabel}
                      </span>
                    )}
                    {e.recipeTitle && <strong>{e.recipeTitle}: </strong>}
                    {e.text}
                    {e.amounts && e.amounts.length > 0 && (
                      <span className="block mt-1 font-medium text-stone-700">
                        {e.amounts.join(" · ")}
                      </span>
                    )}
                    {e.tip && (
                      <span className="block mt-0.5 text-xs italic text-stone-400">{e.tip}</span>
                    )}
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <p className="text-sm text-stone-600">
            Need the ingredients first? <Link href="/shopping" className="text-accent font-medium">View the shopping list →</Link>
          </p>
        </>
      )}
    </div>
  );
}
