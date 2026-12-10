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
