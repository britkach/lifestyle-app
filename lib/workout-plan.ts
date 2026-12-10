import type { Exercise } from "@/lib/lifestyle";

// ---------------------------------------------------------------------------
// 3-day/week workout plan templates: Press / Pull / Hinge (~45 min each).
// Edit the plan here — the plan page and the log-form prefill both read
// from this file. Gym equipment is assumed; `swap` notes a dumbbell (or
// band/bodyweight) alternative where one makes sense.
//
// This is general fitness information, not medical advice.
// ---------------------------------------------------------------------------

export interface PlanExercise {
  /** Name used in the log (kept consistent so progress tracking lines up). */
  name: string;
  /** Optional alternative shown next to the name, e.g. "or Pull-Ups". */
  alt?: string;
  /** Number of sets prefilled in the log form. */
  sets: number;
  /** Display override when the set count is a range, e.g. "1–2". */
  setsLabel?: string;
  /** Target rep range, e.g. "6–8". */
  reps: string;
  /** Rest between sets, e.g. "90 sec". */
  rest: string;
  /** Dumbbell / no-gym swap, if relevant. */
  swap?: string;
}

export interface PlanDay {
  id: "press" | "pull" | "hinge";
  title: string;
  focus: string;
  minutes: string;
  warmup: string;
  exercises: PlanExercise[];
}

export const WORKOUT_PLAN: PlanDay[] = [
  {
    id: "press",
    title: "Press",
    focus: "Chest, shoulders, triceps, quads",
    minutes: "~45 min",
    warmup:
      "5 minutes easy bike/row/walk, a few band pull-aparts, then 1–2 light ramp-up sets of bench press before your first work set.",
    exercises: [
      { name: "Barbell Bench Press", sets: 3, reps: "6–8", rest: "90 sec", swap: "Dumbbell bench press" },
      { name: "Incline DB Press", sets: 3, reps: "8–10", rest: "90 sec" },
      { name: "Seated DB Overhead Press", sets: 2, reps: "8–10", rest: "60 sec" },
      { name: "Cable Lateral Raise", sets: 2, reps: "12–15", rest: "60 sec", swap: "Dumbbell lateral raise" },
      { name: "Rope Pushdown", sets: 2, reps: "10–12", rest: "60 sec", swap: "DB overhead extension" },
      { name: "Leg Press", alt: "or Goblet Squat", sets: 2, reps: "10–12", rest: "90 sec", swap: "Goblet squat with one dumbbell" },
    ],
  },
  {
    id: "pull",
    title: "Pull",
    focus: "Back, rear delts, biceps",
    minutes: "~45 min",
    warmup:
      "5 minutes easy bike/row/walk, a few band rows or scap pull-ups, then 1 light ramp-up set of your first exercise.",
    exercises: [
      { name: "Lat Pulldown", alt: "or Pull-Ups", sets: 3, reps: "6–10", rest: "90 sec", swap: "Band pulldown or one-arm DB row" },
      { name: "Chest-Supported Row", sets: 3, reps: "8–10", rest: "90 sec", swap: "Chest-supported DB row on an incline bench" },
      { name: "Cable Seated Row", sets: 2, reps: "10–12", rest: "60 sec", swap: "One-arm DB row" },
      { name: "Face Pull", sets: 2, reps: "15–20", rest: "60 sec", swap: "Band face pull or DB rear-delt raise" },
      { name: "Incline DB Curl", sets: 2, reps: "10–12", rest: "60 sec" },
      { name: "Hammer Curl", sets: 2, setsLabel: "1–2", reps: "10–12", rest: "60 sec" },
    ],
  },
  {
    id: "hinge",
    title: "Hinge",
    focus: "Glutes, hamstrings, calves, core",
    minutes: "~45 min",
    warmup:
      "5 minutes easy bike/row/walk, a few glute bridges and bodyweight hinges, then 1–2 light ramp-up sets of Romanian deadlift.",
    exercises: [
      { name: "Romanian Deadlift", sets: 3, reps: "6–8", rest: "90 sec", swap: "Dumbbell Romanian deadlift" },
      { name: "Hip Thrust", sets: 3, reps: "8–10", rest: "90 sec", swap: "DB hip thrust or glute bridge" },
      { name: "Lying Leg Curl", sets: 2, reps: "10–12", rest: "60 sec", swap: "DB leg curl or slider leg curl" },
      { name: "Standing Calf Raise", sets: 2, reps: "12–15", rest: "60 sec", swap: "DB calf raise off a step" },
      { name: "Dead Bug", alt: "or Plank", sets: 2, reps: "8–10 per side", rest: "60 sec", swap: "Plank, 30–45 sec" },
    ],
  },
];

export const PLAN_GUIDANCE: { title: string; body: string }[] = [
  {
    title: "Schedule",
    body: "Three sessions a week with at least one rest day between them — for example Press Monday, Pull Wednesday, Hinge Friday. Each session runs about 45 minutes including the warm-up.",
  },
  {
    title: "Warm up",
    body: "Start every session with the 5-minute warm-up on the day's card, plus light ramp-up sets on the first lift. In your first week, keep everything on the easy side while you find your starting weights.",
  },
  {
    title: "Effort",
    body: "Work at about 1–3 reps in reserve: the last rep of a set should feel hard, but you could still do 1–3 more with good form. Rest about 90 seconds between compound sets and 60 seconds between accessories.",
  },
  {
    title: "Progress (double progression)",
    body: "Stay at the same weight until you hit the top of the rep range on every set, then add about 5 lb on upper-body lifts or 10 lb on lower-body lifts next time and build the reps back up. If the smallest jump available feels too big, add reps first.",
  },
  {
    title: "Legs aren't skipped",
    body: "Leg work is spread across the week: leg press (a squat pattern for quads) finishes Press day, and Hinge day covers glutes and hamstrings with Romanian deadlifts, hip thrusts, and leg curls.",
  },
  {
    title: "Pain and safety",
    body: "Muscle effort is fine; sharp or joint pain is a signal to stop that exercise, lighten the load, or swap it for the dumbbell alternative. This plan is general information, not medical advice — check with a clinician or qualified coach if you're unsure what's appropriate for you.",
  },
];

export function planDay(id: string | undefined): PlanDay | undefined {
  return WORKOUT_PLAN.find((d) => d.id === id);
}

function planId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface WorkoutPrefill {
  title: string;
  exercises: Exercise[];
  /** Target guidance per exercise id, shown in the form but not saved. */
  hints: Record<string, string>;
}

/** Build log-form starting values from a plan day: exercises and set
 *  counts filled in, weights/reps left blank to log actuals. */
export function prefillFromPlanDay(day: PlanDay): WorkoutPrefill {
  const hints: Record<string, string> = {};
  const exercises = day.exercises.map((ex) => {
    const id = planId();
    hints[id] =
      `Target: ${ex.setsLabel ?? ex.sets} × ${ex.reps} · rest ${ex.rest}` +
      (ex.alt ? ` · ${ex.alt}` : "") +
      (ex.swap ? ` · swap: ${ex.swap}` : "");
    return {
      id,
      name: ex.name,
      mode: "sets" as const,
      sets: Array.from({ length: ex.sets }, () => ({ id: planId(), reps: null, weight: null })),
      durationMin: null,
      distance: null,
      distanceUnit: "mi" as const,
    };
  });
  return { title: day.title, exercises, hints };
}
