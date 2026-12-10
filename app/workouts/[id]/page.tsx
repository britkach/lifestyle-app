"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import WorkoutForm from "@/components/WorkoutForm";
import { fmtDate, useWorkouts } from "@/lib/lifestyle";

export default function WorkoutDetail({ params }: { params: { id: string } }) {
  const router = useRouter();
  const { workouts, ready, remove } = useWorkouts();
  const [editing, setEditing] = useState(false);
  const w = workouts.find((x) => x.id === params.id);

  if (!ready) return <p className="text-stone-500">Loading…</p>;
  if (!w) {
    return (
      <div className="max-w-2xl mx-auto">
        <Link href="/workouts" className="text-sm text-accent">← Workouts</Link>
        <p className="mt-4 text-stone-600">That workout isn&apos;t in this browser&apos;s data.</p>
      </div>
    );
  }

  if (editing) {
    return (
      <div className="max-w-2xl mx-auto">
        <button type="button" onClick={() => setEditing(false)} className="text-sm text-accent">← Back to workout</button>
        <h1 className="text-2xl font-bold mt-2 mb-4">Edit workout</h1>
        <WorkoutForm existing={w} />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <Link href="/workouts" className="text-sm text-accent">← Workouts</Link>
      <div className="flex flex-wrap items-center gap-2 mt-2">
        <h1 className="text-2xl font-bold">{w.title || "Workout"}</h1>
        <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs capitalize">{w.type}</span>
      </div>
      <p className="text-stone-600 mt-1">{fmtDate(w.date)}</p>

      <div className="space-y-3 mt-5">
        {w.exercises.map((ex) => (
          <section key={ex.id} className="rounded-2xl bg-white border border-stone-200 p-4">
            <h2 className="font-semibold">{ex.name}</h2>
            {ex.mode === "sets" ? (
              <ul className="text-sm text-stone-700 mt-1 space-y-0.5">
                {ex.sets.map((s, i) => (
                  <li key={s.id}>Set {i + 1}: {s.reps ?? "—"} reps{s.weight != null ? ` × ${s.weight} lb` : ""}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-stone-700 mt-1">
                {[ex.durationMin != null ? `${ex.durationMin} min` : null,
                  ex.distance != null ? `${ex.distance} ${ex.distanceUnit}` : null]
                  .filter(Boolean).join(" · ") || "No time/distance recorded"}
              </p>
            )}
          </section>
        ))}
      </div>

      {w.notes && (
        <section className="rounded-2xl bg-white border border-stone-200 p-4 mt-3">
          <h2 className="font-semibold mb-1">Notes</h2>
          <p className="text-sm text-stone-700 whitespace-pre-wrap">{w.notes}</p>
        </section>
      )}

      <div className="flex gap-2 mt-6">
        <button type="button" onClick={() => setEditing(true)}
          className="rounded-full bg-accent text-white px-4 py-2 font-medium">Edit</button>
        <button type="button"
          onClick={() => {
            if (window.confirm("Delete this workout? This can't be undone.")) {
              remove(w.id);
              router.push("/workouts");
            }
          }}
          className="rounded-full border border-red-200 bg-white px-4 py-2 font-medium text-red-700">
          Delete
        </button>
      </div>
    </div>
  );
}
