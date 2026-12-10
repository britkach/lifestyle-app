"use client";
import Link from "next/link";
import { recipes } from "@/lib/recipes";
import { useStore } from "@/components/Store";
import { APP_NAME, APP_TAGLINE } from "@/lib/app";
import {
  useWorkouts, usePanels, workoutsThisWeek, isOutOfRange, fmtDate,
  useBodyMeasurements, useBodyProfile, useHealthDays, kgToDisplay, healthAverage,
} from "@/lib/lifestyle";

export default function Home() {
  const { selections } = useStore();
  const { workouts, ready: workoutsReady } = useWorkouts();
  const { panels, ready: panelsReady } = usePanels();
  const { measurements, ready: bodyReady } = useBodyMeasurements();
  const { profile } = useBodyProfile();
  const { days: healthDays } = useHealthDays();
  const latestWeight = measurements.find((m) => m.weightKg != null);
  const steps7 = healthAverage(healthDays, "steps", 7);
  const nSel = Object.keys(selections).length;
  const latestPanel = panels[0];
  const outOfRange = latestPanel ? latestPanel.markers.filter(isOutOfRange).length : 0;

  const card = "rounded-2xl bg-white shadow-sm border border-stone-200 p-5 flex flex-col gap-2";
  const btn = "mt-auto inline-block rounded-full bg-orange-100 text-accent px-3 py-1.5 text-sm font-medium w-fit";
  const btnSolid = "mt-auto inline-block rounded-full bg-accent text-white px-3 py-1.5 text-sm font-medium w-fit";

  return (
    <div>
      <h1 className="text-2xl font-bold mb-1">{APP_NAME}</h1>
      <p className="text-stone-600 mb-5">{APP_TAGLINE}</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <section className={card}>
          <h2 className="font-semibold text-lg">🍳 Recipes</h2>
          <p className="text-sm text-stone-600">
            {recipes.length} recipes from your saved Facebook &amp; Instagram posts.
            {nSel > 0 ? ` ${nSel} on your shopping list.` : " Nothing on the shopping list yet."}
          </p>
          <div className="mt-auto flex gap-2 pt-2">
            <Link href="/recipes" className={btn}>Browse recipes</Link>
            <Link href="/shopping" className={btn}>Shopping list</Link>
          </div>
        </section>

        <section className={card}>
          <h2 className="font-semibold text-lg">🏋️ Workouts</h2>
          {!workoutsReady ? (
            <p className="text-sm text-stone-500">Loading…</p>
          ) : workouts.length === 0 ? (
            <p className="text-sm text-stone-600">No workouts logged yet. Log your first workout to start tracking progress.</p>
          ) : (
            <p className="text-sm text-stone-600">
              {workoutsThisWeek(workouts)} this week · {workouts.length} total.
              <span className="block">Latest: {workouts[0].title || "Workout"} — {fmtDate(workouts[0].date)}</span>
            </p>
          )}
          <div className="mt-auto flex gap-2 pt-2">
            <Link href="/workouts/new" className={btnSolid}>+ Log workout</Link>
            <Link href="/workouts" className={btn}>History</Link>
          </div>
        </section>

        <section className={card}>
          <h2 className="font-semibold text-lg">⚖️ Body</h2>
          {!bodyReady ? (
            <p className="text-sm text-stone-500">Loading…</p>
          ) : measurements.length === 0 && healthDays.length === 0 ? (
            <p className="text-sm text-stone-600">
              No measurements yet. Log weight and measurements, and import
              Apple Health / Garmin daily data.
            </p>
          ) : (
            <p className="text-sm text-stone-600">
              {latestWeight?.weightKg != null
                ? `Latest weight ${kgToDisplay(latestWeight.weightKg, profile.weightUnit).toFixed(1)} ${profile.weightUnit} (${fmtDate(latestWeight.date)}).`
                : "No weight logged yet."}
              {steps7 && (
                <span className="block">
                  Steps averaging {Math.round(steps7.average).toLocaleString()}/day (last 7 days).
                </span>
              )}
            </p>
          )}
          <div className="mt-auto flex gap-2 pt-2">
            <Link href="/body" className={btnSolid}>+ Log measurement</Link>
            <Link href="/body" className={btn}>Body tracker</Link>
          </div>
        </section>

        <section className={card}>
          <h2 className="font-semibold text-lg">🩸 Blood Work</h2>
          {!panelsReady ? (
            <p className="text-sm text-stone-500">Loading…</p>
          ) : !latestPanel ? (
            <p className="text-sm text-stone-600">No lab panels yet. Add your first panel to track markers over time.</p>
          ) : (
            <p className="text-sm text-stone-600">
              Latest panel {fmtDate(latestPanel.date)}
              {latestPanel.lab ? ` · ${latestPanel.lab}` : ""} · {latestPanel.markers.length} markers
              {outOfRange > 0
                ? <span className="block text-red-700 font-medium">{outOfRange} out of range</span>
                : <span className="block">All markers in range</span>}
            </p>
          )}
          <div className="mt-auto flex gap-2 pt-2">
            <Link href="/blood-work/new" className={btnSolid}>+ Add panel</Link>
            <Link href="/blood-work" className={btn}>History</Link>
          </div>
        </section>
      </div>
      <p className="text-xs text-stone-500 mt-6">
        Workout, body, health, and blood-work data currently live only in this browser (localStorage)
        until Supabase sign-in and owner-only storage are set up.
      </p>
    </div>
  );
}
