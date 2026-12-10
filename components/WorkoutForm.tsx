"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Exercise, Workout, WorkoutType, newId, todayISO, useWorkouts,
} from "@/lib/lifestyle";
import type { WorkoutPrefill } from "@/lib/workout-plan";

const input = "rounded-xl border border-stone-300 bg-white px-3 py-2 w-full";
const smallInput = "rounded-lg border border-stone-300 bg-white px-2 py-1.5 w-full";
const label = "block text-sm font-medium mb-1";

function blankExercise(mode: Exercise["mode"] = "sets"): Exercise {
  return {
    id: newId(), name: "", mode,
    sets: [{ id: newId(), reps: null, weight: null }],
    durationMin: null, distance: null, distanceUnit: "mi",
  };
}

const numOrNull = (v: string) => {
  const n = parseFloat(v);
  return v.trim() === "" || Number.isNaN(n) ? null : n;
};

export default function WorkoutForm({ existing, initial }: { existing?: Workout; initial?: WorkoutPrefill }) {
  const router = useRouter();
  const { save } = useWorkouts();
  const [date, setDate] = useState(existing?.date ?? todayISO());
  const [title, setTitle] = useState(existing?.title ?? initial?.title ?? "");
  const [type, setType] = useState<WorkoutType>(existing?.type ?? "strength");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [exercises, setExercises] = useState<Exercise[]>(
    existing?.exercises.length ? existing.exercises
      : initial?.exercises.length ? initial.exercises
      : [blankExercise()]
  );
  const [error, setError] = useState("");

  const patchExercise = (id: string, patch: Partial<Exercise>) =>
    setExercises((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)));

  function onSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    const cleaned = exercises
      .map((e) => ({ ...e, name: e.name.trim() }))
      .filter((e) => e.name !== "");
    if (!date) return setError("Pick a date.");
    if (cleaned.length === 0) return setError("Add at least one exercise with a name.");
    const now = new Date().toISOString();
    const workout: Workout = {
      id: existing?.id ?? newId(),
      date, title: title.trim(), type, notes: notes.trim(),
      exercises: cleaned,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    save(workout);
    router.push(`/workouts/${workout.id}`);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className={label} htmlFor="w-date">Date</label>
          <input id="w-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={input} required />
        </div>
        <div>
          <label className={label} htmlFor="w-title">Title</label>
          <input id="w-title" value={title} onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Upper body, Morning run" className={input} />
        </div>
        <div>
          <label className={label} htmlFor="w-type">Type</label>
          <select id="w-type" value={type} onChange={(e) => setType(e.target.value as WorkoutType)} className={input}>
            <option value="strength">Strength</option>
            <option value="cardio">Cardio</option>
            <option value="other">Other</option>
          </select>
        </div>
      </div>

      <div className="space-y-4">
        {exercises.map((ex, i) => (
          <fieldset key={ex.id} className="rounded-2xl bg-white border border-stone-200 p-4">
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-48">
                <label className={label} htmlFor={`ex-name-${ex.id}`}>Exercise {i + 1}</label>
                <input id={`ex-name-${ex.id}`} value={ex.name}
                  onChange={(e) => patchExercise(ex.id, { name: e.target.value })}
                  placeholder="e.g. Bench press, Run" className={input} />
              </div>
              <div>
                <label className={label} htmlFor={`ex-mode-${ex.id}`}>Kind</label>
                <select id={`ex-mode-${ex.id}`} value={ex.mode}
                  onChange={(e) => patchExercise(ex.id, { mode: e.target.value as Exercise["mode"] })}
                  className={input}>
                  <option value="sets">Sets (reps + weight)</option>
                  <option value="cardio">Cardio (time / distance)</option>
                </select>
              </div>
              {exercises.length > 1 && (
                <button type="button"
                  onClick={() => setExercises((prev) => prev.filter((e) => e.id !== ex.id))}
                  className="rounded-full border border-red-200 px-3 py-2 text-sm text-red-700">
                  Remove exercise
                </button>
              )}
            </div>
            {initial?.hints[ex.id] && (
              <p className="mt-2 text-xs text-stone-500">{initial.hints[ex.id]}</p>
            )}

            {ex.mode === "sets" ? (
              <div className="mt-3 space-y-2">
                <div className="grid grid-cols-[3rem_1fr_1fr_2.5rem] gap-2 text-xs font-medium text-stone-500">
                  <span>Set</span><span>Reps</span><span>Weight (lb)</span><span />
                </div>
                {ex.sets.map((s, si) => (
                  <div key={s.id} className="grid grid-cols-[3rem_1fr_1fr_2.5rem] gap-2 items-center">
                    <span className="text-sm text-stone-500">{si + 1}</span>
                    <input aria-label={`Set ${si + 1} reps`} type="number" min="0" inputMode="numeric"
                      value={s.reps ?? ""} className={smallInput}
                      onChange={(e) => patchExercise(ex.id, {
                        sets: ex.sets.map((x) => x.id === s.id ? { ...x, reps: numOrNull(e.target.value) } : x),
                      })} />
                    <input aria-label={`Set ${si + 1} weight in pounds`} type="number" min="0" step="any" inputMode="decimal"
                      value={s.weight ?? ""} className={smallInput}
                      onChange={(e) => patchExercise(ex.id, {
                        sets: ex.sets.map((x) => x.id === s.id ? { ...x, weight: numOrNull(e.target.value) } : x),
                      })} />
                    {ex.sets.length > 1 ? (
                      <button type="button" aria-label={`Remove set ${si + 1}`}
                        onClick={() => patchExercise(ex.id, { sets: ex.sets.filter((x) => x.id !== s.id) })}
                        className="text-red-700 text-lg leading-none">×</button>
                    ) : <span />}
                  </div>
                ))}
                <button type="button"
                  onClick={() => patchExercise(ex.id, { sets: [...ex.sets, { id: newId(), reps: null, weight: null }] })}
                  className="rounded-full bg-orange-100 text-accent px-3 py-1.5 text-sm font-medium">
                  + Add set
                </button>
              </div>
            ) : (
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <div>
                  <label className={label} htmlFor={`ex-dur-${ex.id}`}>Duration (min)</label>
                  <input id={`ex-dur-${ex.id}`} type="number" min="0" step="any" inputMode="decimal"
                    value={ex.durationMin ?? ""} className={input}
                    onChange={(e) => patchExercise(ex.id, { durationMin: numOrNull(e.target.value) })} />
                </div>
                <div>
                  <label className={label} htmlFor={`ex-dist-${ex.id}`}>Distance</label>
                  <input id={`ex-dist-${ex.id}`} type="number" min="0" step="any" inputMode="decimal"
                    value={ex.distance ?? ""} className={input}
                    onChange={(e) => patchExercise(ex.id, { distance: numOrNull(e.target.value) })} />
                </div>
                <div>
                  <label className={label} htmlFor={`ex-unit-${ex.id}`}>Unit</label>
                  <select id={`ex-unit-${ex.id}`} value={ex.distanceUnit} className={input}
                    onChange={(e) => patchExercise(ex.id, { distanceUnit: e.target.value as Exercise["distanceUnit"] })}>
                    <option value="mi">miles</option>
                    <option value="km">km</option>
                  </select>
                </div>
              </div>
            )}
          </fieldset>
        ))}
        <button type="button" onClick={() => setExercises((prev) => [...prev, blankExercise(type === "cardio" ? "cardio" : "sets")])}
          className="rounded-full bg-orange-100 text-accent px-4 py-2 text-sm font-medium">
          + Add exercise
        </button>
      </div>

      <div>
        <label className={label} htmlFor="w-notes">Notes</label>
        <textarea id="w-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3}
          placeholder="How it felt, anything to remember…" className={input} />
      </div>

      {error && <p role="alert" className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-800">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className="rounded-full bg-accent text-white px-5 py-2.5 font-medium">
          {existing ? "Save changes" : "Log workout"}
        </button>
        <button type="button" onClick={() => router.push(existing ? `/workouts/${existing.id}` : initial ? "/workouts/plan" : "/workouts")}
          className="rounded-full border border-stone-300 bg-white px-5 py-2.5 font-medium">
          Cancel
        </button>
      </div>
    </form>
  );
}
