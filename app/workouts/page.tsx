"use client";
import Link from "next/link";
import { useState } from "react";
import {
  Workout, exerciseProgress, fmtDate, useWorkouts, workoutsThisWeek,
} from "@/lib/lifestyle";

function summarize(w: Workout): string {
  return w.exercises
    .map((e) => e.mode === "sets"
      ? `${e.name} (${e.sets.length} set${e.sets.length === 1 ? "" : "s"})`
      : `${e.name}${e.durationMin != null ? ` ${e.durationMin} min` : ""}${e.distance != null ? ` · ${e.distance} ${e.distanceUnit}` : ""}`)
    .join(" · ");
}

/** Workouts per week for the last 8 calendar weeks (Mon-start). */
function weeklyCounts(workouts: Workout[]) {
  const out: { label: string; count: number }[] = [];
  const now = new Date();
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  for (let i = 7; i >= 0; i--) {
    const start = new Date(monday); start.setDate(start.getDate() - i * 7);
    const end = new Date(start); end.setDate(end.getDate() + 6);
    out.push({
      label: start.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      count: workouts.filter((w) => w.date >= iso(start) && w.date <= iso(end)).length,
    });
  }
  return out;
}

export default function Workouts() {
  const { workouts, ready } = useWorkouts();
  const progress = exerciseProgress(workouts);
  const [openExercise, setOpenExercise] = useState<string | null>(null);
  const weeks = weeklyCounts(workouts);
  const maxWeek = Math.max(1, ...weeks.map((w) => w.count));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="text-2xl font-bold">Workouts</h1>
          {ready && workouts.length > 0 && (
            <p className="text-stone-600">{workoutsThisWeek(workouts)} this week · {workouts.length} total</p>
          )}
        </div>
        <div className="flex gap-2">
          <Link href="/workouts/plan" className="rounded-full border border-stone-300 bg-white px-4 py-2 font-medium">3-day plan</Link>
          <Link href="/workouts/new" className="rounded-full bg-accent text-white px-4 py-2 font-medium">+ Log workout</Link>
        </div>
      </div>

      {!ready ? <p className="text-stone-500">Loading…</p> : workouts.length === 0 ? (
        <div className="rounded-2xl bg-white border border-stone-200 p-6 text-center">
          <p className="font-medium mb-1">No workouts logged yet</p>
          <p className="text-sm text-stone-600 mb-4">Start from the 3-day Press / Pull / Hinge plan, or log a workout from scratch.</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Link href="/workouts/plan" className="rounded-full bg-accent text-white px-4 py-2 font-medium">View 3-day plan</Link>
            <Link href="/workouts/new" className="rounded-full border border-stone-300 bg-white px-4 py-2 font-medium">Log your first workout</Link>
          </div>
        </div>
      ) : (
        <>
          <section className="rounded-2xl bg-white border border-stone-200 p-4 mb-6">
            <h2 className="font-semibold mb-3">Workouts per week (last 8 weeks)</h2>
            <div className="flex items-end gap-2 h-28">
              {weeks.map((w, i) => (
                <div key={i} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-xs font-medium">{w.count || ""}</span>
                  <div className="w-full rounded-t bg-accent/80" style={{ height: `${Math.max(4, (w.count / maxWeek) * 72)}px` }} />
                  <span className="text-[10px] text-stone-500">{w.label}</span>
                </div>
              ))}
            </div>
          </section>

          {progress.length > 0 && (
            <section className="mb-6">
              <h2 className="font-semibold text-lg mb-2">Exercise progress</h2>
              <ul className="rounded-2xl bg-white border border-stone-200 divide-y divide-stone-100">
                {progress.map((p) => {
                  const open = openExercise === p.name;
                  const chrono = [...p.sessions].reverse().filter((s) => s.topWeight != null);
                  const maxTop = Math.max(1, ...chrono.map((s) => s.topWeight ?? 0));
                  return (
                    <li key={p.name}>
                      <button type="button" onClick={() => setOpenExercise(open ? null : p.name)}
                        aria-expanded={open}
                        className="w-full flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-left">
                        <span className="font-medium">{p.name}</span>
                        <span className="text-sm text-stone-600">
                          {p.bestWeight != null && <>Best {p.bestWeight} lb · </>}
                          {p.sessions.length} session{p.sessions.length === 1 ? "" : "s"} · last {fmtDate(p.sessions[0].date)}
                          <span aria-hidden> {open ? "▾" : "▸"}</span>
                        </span>
                      </button>
                      {open && (
                        <div className="px-4 pb-4">
                          {chrono.length > 1 && (
                            <div className="flex items-end gap-1 h-20 mb-3" aria-hidden>
                              {chrono.map((s, i) => (
                                <div key={i} title={`${fmtDate(s.date)}: ${s.topWeight} lb`}
                                  className="flex-1 rounded-t bg-orange-300"
                                  style={{ height: `${Math.max(6, ((s.topWeight ?? 0) / maxTop) * 72)}px` }} />
                              ))}
                            </div>
                          )}
                          <ul className="text-sm text-stone-600 space-y-1">
                            {p.sessions.slice(0, 8).map((s, i) => (
                              <li key={i}>
                                <Link href={`/workouts/${s.workoutId}`} className="text-accent">{fmtDate(s.date)}</Link>
                                {" — "}{s.sets.map((set) =>
                                  `${set.reps ?? "—"}${set.weight != null ? ` × ${set.weight} lb` : ""}`).join(", ")}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <h2 className="font-semibold text-lg mb-2">History</h2>
          <ul className="space-y-3">
            {workouts.map((w) => (
              <li key={w.id}>
                <Link href={`/workouts/${w.id}`}
                  className="block rounded-2xl bg-white border border-stone-200 p-4 hover:border-accent">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{w.title || "Workout"}</span>
                    <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs capitalize">{w.type}</span>
                    <span className="text-sm text-stone-500 ml-auto">{fmtDate(w.date)}</span>
                  </div>
                  <p className="text-sm text-stone-600 mt-1">{summarize(w)}</p>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
