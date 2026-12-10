import Link from "next/link";
import WorkoutForm from "@/components/WorkoutForm";
import { planDay, prefillFromPlanDay } from "@/lib/workout-plan";

export default function NewWorkout({ searchParams }: { searchParams: { template?: string } }) {
  const day = planDay(searchParams.template);
  return (
    <div className="max-w-2xl mx-auto">
      <Link href={day ? "/workouts/plan" : "/workouts"} className="text-sm text-accent">
        ← {day ? "3-day plan" : "Workouts"}
      </Link>
      <h1 className="text-2xl font-bold mt-2 mb-4">
        {day ? `Log ${day.title} workout` : "Log workout"}
      </h1>
      {day && (
        <p className="text-sm text-stone-600 -mt-2 mb-4">
          Exercises and set counts are prefilled from the plan — fill in the
          reps and weight you actually did, and adjust sets as needed.
        </p>
      )}
      <WorkoutForm initial={day ? prefillFromPlanDay(day) : undefined} />
    </div>
  );
}
