"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { recipes, categories } from "@/lib/recipes";
import SelectControls from "@/components/SelectControls";
import { useStore } from "@/components/Store";
export default function Home() {
  const [q, setQ] = useState(""); const [platform, setPlatform] = useState("all"); const [cat, setCat] = useState("all");
  const { selections } = useStore();
  const shown = useMemo(() => recipes.filter((r) =>
    (platform === "all" || r.platform === platform) &&
    (cat === "all" || r.category === cat) &&
    (r.title + " " + r.author + " " + r.ingredients.map((i) => i.item).join(" ")).toLowerCase().includes(q.toLowerCase())
  ), [q, platform, cat]);
  const nSel = Object.keys(selections).length;
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-1"><h1 className="text-2xl font-bold">Recipes</h1><div className="flex gap-2"><button onClick={() => window.location.reload()} className="rounded-full bg-accent text-white px-3 py-1.5 text-sm font-medium">Update recipes</button><Link href="/shopping" className="rounded-full bg-orange-100 text-accent px-3 py-1.5 text-sm font-medium">Shopping list{nSel>0?` (${nSel})`:""}</Link><Link href="/plan" className="rounded-full bg-orange-100 text-accent px-3 py-1.5 text-sm font-medium">Cooking plan{nSel>0?` (${nSel})`:""}</Link></div></div>
      <p className="text-xs text-stone-500 mb-2">New saved posts are scanned every Sunday. Tap Update to load the latest recipes.</p>
      <p className="text-stone-600 mb-4">{recipes.length} recipes imported from your saved Facebook &amp; Instagram posts.
        {nSel > 0 && <> {nSel} selected — <Link className="text-accent font-medium" href="/shopping">view shopping list →</Link> · <Link className="text-accent font-medium" href="/plan">cooking plan →</Link></>}</p>
      <div className="flex flex-wrap gap-2 mb-5">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search recipes or ingredients…"
          className="flex-1 min-w-52 rounded-xl border border-stone-300 bg-white px-3 py-2" />
        <select value={platform} onChange={(e) => setPlatform(e.target.value)} aria-label="Platform"
          className="rounded-xl border border-stone-300 bg-white px-3 py-2">
          <option value="all">All platforms</option><option value="facebook">Facebook</option><option value="instagram">Instagram</option>
        </select>
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category"
          className="rounded-xl border border-stone-300 bg-white px-3 py-2 capitalize">
          <option value="all">All categories</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      {shown.length === 0 && <p className="text-stone-500">No recipes match.</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((r) => (
          <article key={r.id} className="rounded-2xl bg-white shadow-sm border border-stone-200 p-4 flex flex-col gap-2 overflow-hidden">
            {r.image && (
              <Link href={`/recipes/${r.id}`} className="-mx-4 -mt-4 mb-1 block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={r.image} alt={r.title} loading="lazy"
                  className="h-40 w-full object-cover"
                  onError={(e) => { e.currentTarget.style.display = "none"; }} />
              </Link>
            )}
            <div className="flex gap-2 text-xs">
              <span className="rounded-full bg-stone-100 px-2 py-0.5 capitalize">{r.platform}</span>
              <span className="rounded-full bg-orange-50 text-accent px-2 py-0.5 capitalize">{r.category}</span>
              {r.servings && <span className="rounded-full bg-stone-100 px-2 py-0.5">Serves {r.servings}</span>}
            </div>
            <Link href={`/recipes/${r.id}`} className="font-semibold leading-snug hover:text-accent">{r.title}</Link>
            <p className="text-sm text-stone-500">by {r.author} · {r.ingredients.length} ingredients · {r.steps.length} steps</p>
            <div className="mt-auto pt-2"><SelectControls id={r.id} /></div>
          </article>
        ))}
      </div>
    </div>
  );
}
