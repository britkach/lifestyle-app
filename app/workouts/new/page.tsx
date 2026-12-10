"use client";
import Link from "next/link";
import WorkoutForm from "@/components/WorkoutForm";

export default function NewWorkout() {
  return (
    <div className="max-w-2xl mx-auto">
      <Link href="/workouts" className="text-sm text-accent">← Workouts</Link>
      <h1 className="text-2xl font-bold mt-2 mb-4">Log workout</h1>
      <WorkoutForm />
    </div>
  );
}
