import Link from "next/link";
import { PLAN_GUIDANCE, WORKOUT_PLAN } from "@/lib/workout-plan";

export default function WorkoutPlan() {
  return (
    <div>
      <Link href="/workouts" className="text-sm text-accent">← Workouts</Link>
      <h1 className="text-2xl font-bold mt-2">3-day workout plan</h1>
      <p className="text-stone-600 mt-1 mb-5">
        Press / Pull / Hinge, about 45 minutes each, with at least a rest day
        between sessions (e.g. Mon / Wed / Fri). Gym equipment assumed;
        dumbbell swaps are noted where they fit.
      </p>

      <div className="grid gap-4 lg:grid-cols-3">
        {WORKOUT_PLAN.map((day) => (
          <section key={day.id} className="rounded-2xl bg-white border border-stone-200 p-4 flex flex-col">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold">{day.title}</h2>
              <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs">{day.minutes}</span>
            </div>
            <p className="text-sm text-stone-600">{day.focus}</p>
            <p className="text-sm text-stone-600 mt-3">
              <span className="font-medium text-stone-800">Warm-up:</span> {day.warmup}
            </p>

            <ul className="mt-3 space-y-2.5 text-sm flex-1">
              {day.exercises.map((ex) => (
                <li key={ex.name} className="border-t border-stone-100 pt-2.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-medium">
                      {ex.name}
                      {ex.alt && <span className="font-normal text-stone-500"> {ex.alt}</span>}
                    </span>
                    <span className="whitespace-nowrap">{ex.setsLabel ?? ex.sets} × {ex.reps}</span>
                  </div>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Rest {ex.rest}
                    {ex.swap && <> · Swap: {ex.swap}</>}
                  </p>
                </li>
              ))}
            </ul>

            <Link href={`/workouts/new?template=${day.id}`}
              className="mt-4 rounded-full bg-accent text-white px-4 py-2 font-medium text-center">
              Start {day.title} workout
            </Link>
          </section>
        ))}
      </div>

      <section className="rounded-2xl bg-white border border-stone-200 p-4 mt-6">
        <h2 className="font-semibold text-lg mb-3">How to run it</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {PLAN_GUIDANCE.map((g) => (
            <div key={g.title}>
              <h3 className="font-medium text-sm">{g.title}</h3>
              <p className="text-sm text-stone-600 mt-0.5">{g.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
