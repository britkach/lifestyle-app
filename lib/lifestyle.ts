"use client";
import { useEffect, useState } from "react";

// ---------------------------------------------------------------------------
// Local-only data layer for Workouts and Blood Work.
// Everything persists in this browser's localStorage until Supabase
// (auth + owner-only RLS) is set up. These hooks are the seam: swap the
// load/save for per-user table queries and the component APIs stay the same.
// ---------------------------------------------------------------------------

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Today as a local YYYY-MM-DD string (for date inputs / defaults). */
export function todayISO(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fmtDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

/** Generic localStorage-backed state. Starts empty, loads after mount. */
export function useLocalState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw != null) setValue(JSON.parse(raw) as T);
    } catch {}
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    if (ready) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
    }
  }, [key, value, ready]);
  return [value, setValue, ready] as const;
}

// ---------------------------------------------------------------------------
// Workouts
// ---------------------------------------------------------------------------

export type WorkoutType = "strength" | "cardio" | "other";

export interface WorkoutSet {
  id: string;
  reps: number | null;
  weight: number | null; // lb
}

export interface Exercise {
  id: string;
  name: string;
  mode: "sets" | "cardio";
  sets: WorkoutSet[];
  durationMin: number | null;
  distance: number | null;
  distanceUnit: "mi" | "km";
}

export interface Workout {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  type: WorkoutType;
  notes: string;
  exercises: Exercise[];
  createdAt: string;
  updatedAt: string;
}

export const WORKOUTS_KEY = "lifestyle-workouts";

export function useWorkouts() {
  const [workouts, setWorkouts, ready] = useLocalState<Workout[]>(WORKOUTS_KEY, []);
  const sorted = [...workouts].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  return {
    workouts: sorted,
    ready,
    save: (w: Workout) =>
      setWorkouts((prev) => {
        const i = prev.findIndex((x) => x.id === w.id);
        if (i === -1) return [...prev, w];
        const next = [...prev];
        next[i] = w;
        return next;
      }),
    remove: (id: string) => setWorkouts((prev) => prev.filter((x) => x.id !== id)),
  };
}

/** Workouts in the current calendar week (Mon–Sun, local). */
export function workoutsThisWeek(workouts: Workout[]): number {
  const now = new Date();
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dow = (monday.getDay() + 6) % 7; // Mon=0
  monday.setDate(monday.getDate() - dow);
  const sunday = new Date(monday);
  sunday.setDate(sunday.getDate() + 6);
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const [from, to] = [iso(monday), iso(sunday)];
  return workouts.filter((w) => w.date >= from && w.date <= to).length;
}

export interface ExerciseProgress {
  name: string;
  bestWeight: number | null;
  sessions: { date: string; workoutId: string; topWeight: number | null; sets: WorkoutSet[] }[];
}

/** Per-exercise progress from strength (sets) entries, most recent first. */
export function exerciseProgress(workouts: Workout[]): ExerciseProgress[] {
  const map = new Map<string, ExerciseProgress>();
  for (const w of [...workouts].sort((a, b) => a.date.localeCompare(b.date))) {
    for (const ex of w.exercises) {
      if (ex.mode !== "sets" || !ex.name.trim()) continue;
      const key = ex.name.trim().toLowerCase();
      const entry = map.get(key) ?? { name: ex.name.trim(), bestWeight: null, sessions: [] };
      const weights = ex.sets.map((s) => s.weight).filter((x): x is number => x != null);
      const top = weights.length ? Math.max(...weights) : null;
      if (top != null && (entry.bestWeight == null || top > entry.bestWeight)) entry.bestWeight = top;
      entry.sessions.push({ date: w.date, workoutId: w.id, topWeight: top, sets: ex.sets });
      map.set(key, entry);
    }
  }
  return [...map.values()]
    .map((e) => ({ ...e, sessions: [...e.sessions].reverse() }))
    .sort((a, b) => (b.sessions[0]?.date ?? "").localeCompare(a.sessions[0]?.date ?? ""));
}

// ---------------------------------------------------------------------------
// Blood work
// ---------------------------------------------------------------------------

export interface Marker {
  id: string;
  name: string;
  value: number | null;
  unit: string;
  refLow: number | null;
  refHigh: number | null;
}

export interface LabPanel {
  id: string;
  date: string; // YYYY-MM-DD
  lab: string;
  notes: string;
  markers: Marker[];
  createdAt: string;
  updatedAt: string;
}

export const PANELS_KEY = "lifestyle-blood-panels";

export function usePanels() {
  const [panels, setPanels, ready] = useLocalState<LabPanel[]>(PANELS_KEY, []);
  const sorted = [...panels].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  return {
    panels: sorted,
    ready,
    save: (p: LabPanel) =>
      setPanels((prev) => {
        const i = prev.findIndex((x) => x.id === p.id);
        if (i === -1) return [...prev, p];
        const next = [...prev];
        next[i] = p;
        return next;
      }),
    remove: (id: string) => setPanels((prev) => prev.filter((x) => x.id !== id)),
  };
}

export function isOutOfRange(m: Marker): boolean {
  if (m.value == null) return false;
  if (m.refLow != null && m.value < m.refLow) return true;
  if (m.refHigh != null && m.value > m.refHigh) return true;
  return false;
}

/**
 * Common-marker templates. Units/ranges are editable defaults only —
 * labs differ, so always match the range printed on the actual report.
 * Not medical advice.
 */
export const MARKER_TEMPLATES: Omit<Marker, "id" | "value">[] = [
  { name: "Total cholesterol", unit: "mg/dL", refLow: null, refHigh: 200 },
  { name: "LDL cholesterol", unit: "mg/dL", refLow: null, refHigh: 100 },
  { name: "HDL cholesterol", unit: "mg/dL", refLow: 40, refHigh: null },
  { name: "Triglycerides", unit: "mg/dL", refLow: null, refHigh: 150 },
  { name: "Glucose (fasting)", unit: "mg/dL", refLow: 70, refHigh: 99 },
  { name: "Hemoglobin A1C", unit: "%", refLow: null, refHigh: 5.6 },
  { name: "Testosterone (total)", unit: "ng/dL", refLow: 264, refHigh: 916 },
  { name: "Vitamin D 25-OH", unit: "ng/mL", refLow: 30, refHigh: 100 },
  { name: "TSH", unit: "mIU/L", refLow: 0.45, refHigh: 4.5 },
  { name: "Creatinine", unit: "mg/dL", refLow: 0.74, refHigh: 1.35 },
  { name: "ALT", unit: "U/L", refLow: null, refHigh: 44 },
  { name: "AST", unit: "U/L", refLow: null, refHigh: 40 },
];

// ---------------------------------------------------------------------------
// Body tracker + imported daily health metrics
// Canonical storage is metric (cm / kg); display units live in the profile.
// ---------------------------------------------------------------------------

export interface BodyProfile {
  heightCm: number | null;
  dateOfBirth: string; // YYYY-MM-DD or ""
  sex: "" | "female" | "male" | "other" | "prefer-not-to-say";
  heightUnit: "imperial" | "metric";
  weightUnit: "lb" | "kg";
}

export const DEFAULT_BODY_PROFILE: BodyProfile = {
  heightCm: null,
  dateOfBirth: "",
  sex: "",
  heightUnit: "imperial",
  weightUnit: "lb",
};

export const BODY_PROFILE_KEY = "lifestyle-body-profile";

export function useBodyProfile() {
  const [profile, setProfile, ready] = useLocalState<BodyProfile>(
    BODY_PROFILE_KEY,
    DEFAULT_BODY_PROFILE
  );
  // Merge defaults so older/partial stored profiles stay valid.
  return { profile: { ...DEFAULT_BODY_PROFILE, ...profile }, setProfile, ready };
}

export interface BodyMeasurement {
  id: string;
  date: string; // YYYY-MM-DD
  weightKg: number | null;
  bodyFatPct: number | null;
  waistCm: number | null;
  chestCm: number | null;
  armCm: number | null;
  thighCm: number | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export const BODY_MEASUREMENTS_KEY = "lifestyle-body-measurements";

export function useBodyMeasurements() {
  const [measurements, setMeasurements, ready] = useLocalState<BodyMeasurement[]>(
    BODY_MEASUREMENTS_KEY,
    []
  );
  const sorted = [...measurements].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
  );
  return {
    measurements: sorted,
    ready,
    save: (m: BodyMeasurement) =>
      setMeasurements((prev) => {
        const i = prev.findIndex((x) => x.id === m.id);
        if (i === -1) return [...prev, m];
        const next = [...prev];
        next[i] = m;
        return next;
      }),
    remove: (id: string) => setMeasurements((prev) => prev.filter((x) => x.id !== id)),
  };
}

export const LB_PER_KG = 2.2046226218;
export const CM_PER_IN = 2.54;

export function kgToDisplay(kg: number, unit: "lb" | "kg"): number {
  return unit === "lb" ? kg * LB_PER_KG : kg;
}
export function displayToKg(value: number, unit: "lb" | "kg"): number {
  return unit === "lb" ? value / LB_PER_KG : value;
}
export function cmToDisplay(cm: number, unit: "lb" | "kg"): number {
  // Circumferences follow the weight-unit preference: imperial -> inches.
  return unit === "lb" ? cm / CM_PER_IN : cm;
}
export function displayToCm(value: number, unit: "lb" | "kg"): number {
  return unit === "lb" ? value * CM_PER_IN : value;
}

/** BMI from height + weight, or null if either is missing/implausible. */
export function computeBmi(heightCm: number | null, weightKg: number | null): number | null {
  if (!heightCm || !weightKg || heightCm < 50 || heightCm > 280 || weightKg <= 0) return null;
  const m = heightCm / 100;
  return weightKg / (m * m);
}

export interface HealthDay {
  id: string;
  date: string; // YYYY-MM-DD
  steps: number | null;
  restingHeartRate: number | null; // bpm
  sleepHours: number | null;
  weightKg: number | null;
  activeCalories: number | null; // kcal
  source: string; // e.g. "Apple Health", "Garmin via Apple Health", "CSV import"
  createdAt: string;
  updatedAt: string;
}

export const HEALTH_DAYS_KEY = "lifestyle-health-days";

export function useHealthDays() {
  const [days, setDays, ready] = useLocalState<HealthDay[]>(HEALTH_DAYS_KEY, []);
  const sorted = [...days].sort((a, b) => b.date.localeCompare(a.date));
  return {
    days: sorted,
    ready,
    /** Insert new days; for an existing date, non-null imported fields win. */
    mergeDays: (incoming: HealthDay[]) =>
      setDays((prev) => {
        const byDate = new Map(prev.map((d) => [d.date, d]));
        for (const inc of incoming) {
          const existing = byDate.get(inc.date);
          if (!existing) {
            byDate.set(inc.date, inc);
          } else {
            byDate.set(inc.date, {
              ...existing,
              steps: inc.steps ?? existing.steps,
              restingHeartRate: inc.restingHeartRate ?? existing.restingHeartRate,
              sleepHours: inc.sleepHours ?? existing.sleepHours,
              weightKg: inc.weightKg ?? existing.weightKg,
              activeCalories: inc.activeCalories ?? existing.activeCalories,
              source: inc.source || existing.source,
              updatedAt: inc.updatedAt,
            });
          }
        }
        return [...byDate.values()];
      }),
    remove: (id: string) => setDays((prev) => prev.filter((x) => x.id !== id)),
    clear: () => setDays([]),
  };
}

/** Average of a metric over the trailing N days ending at the latest day. */
export function healthAverage(
  days: HealthDay[],
  field: "steps" | "restingHeartRate" | "sleepHours" | "weightKg" | "activeCalories",
  windowDays: number
): { average: number; count: number; endDate: string } | null {
  if (days.length === 0) return null;
  const endDate = days[0].date; // days sorted newest first
  const end = new Date(`${endDate}T00:00:00`);
  const start = new Date(end);
  start.setDate(start.getDate() - (windowDays - 1));
  const pad = (n: number) => String(n).padStart(2, "0");
  const startISO = `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`;
  const values = days
    .filter((d) => d.date >= startISO && d.date <= endDate)
    .map((d) => d[field])
    .filter((v): v is number => v != null);
  if (values.length === 0) return null;
  return {
    average: values.reduce((a, b) => a + b, 0) / values.length,
    count: values.length,
    endDate,
  };
}
