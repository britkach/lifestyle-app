// ---------------------------------------------------------------------------
// Daily health-metrics CSV import — the landing spot for Apple Health /
// Garmin data that Muse imports later (Garmin Connect -> Apple Health ->
// Muse -> this import), plus any generic daily-metrics CSV.
// Pure parsing logic, reusing the lab CSV tokenizer/date/number helpers.
// ---------------------------------------------------------------------------

import { parseCsvRows, parseLabDate, parseLabNumber } from "./labCsv";
import { LB_PER_KG, type HealthDay } from "./lifestyle";

export interface ImportedHealthDay {
  date: string;
  steps: number | null;
  restingHeartRate: number | null;
  sleepHours: number | null;
  weightKg: number | null;
  activeCalories: number | null;
}

export interface HealthCsvParseResult {
  days: ImportedHealthDay[]; // newest first
  errors: string[]; // if non-empty, save nothing
  warnings: string[];
  detectedColumns: Partial<Record<HealthField, string>>;
  dataRows: number;
}

export type HealthField =
  | "date" | "steps" | "restingHeartRate" | "sleepHours" | "sleepMinutes"
  | "weight" | "activeCalories";

const HEADER_VARIANTS: Record<HealthField, string[]> = {
  date: ["date", "day", "datetime", "timestamp", "startdate", "recorddate"],
  steps: ["steps", "stepcount", "stepstotal", "dailysteps"],
  restingHeartRate: [
    "restingheartrate", "restinghr", "rhr", "restingbpm",
    "heartrateresting", "restingheartratebpm",
  ],
  sleepHours: [
    "sleephours", "sleepdurationhours", "hoursslept", "sleep",
    "sleepduration", "totalsleep", "totalsleephours", "asleephours",
  ],
  sleepMinutes: ["sleepminutes", "sleepdurationminutes", "minutesslept", "totalsleepminutes"],
  weight: [
    "weight", "bodyweight", "weightlb", "weightlbs", "weightkg",
    "bodyweightlb", "bodyweightkg", "mass",
  ],
  activeCalories: [
    "activecalories", "activeenergy", "activekcal", "activecalorieskcal",
    "activitycalories", "caloriesactive", "activeenergyburned",
  ],
};

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function parseHealthCsv(text: string): HealthCsvParseResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const rows = parseCsvRows(text).filter((r) => r.cells.some((c) => c.trim() !== ""));
  if (rows.length === 0) {
    return { days: [], errors: ["The file is empty."], warnings, detectedColumns: {}, dataRows: 0 };
  }

  const header = rows[0].cells.map((c) => c.trim());
  const colIndex = new Map<HealthField, number>();
  const detectedColumns: Partial<Record<HealthField, string>> = {};
  const claimed = new Set<number>();
  const priority: HealthField[] = [
    "date", "steps", "restingHeartRate", "sleepMinutes", "sleepHours", "weight", "activeCalories",
  ];
  for (const field of priority) {
    const idx = header.findIndex(
      (h, i) => !claimed.has(i) && HEADER_VARIANTS[field].includes(normalizeHeader(h))
    );
    if (idx !== -1) {
      colIndex.set(field, idx);
      claimed.add(idx);
      detectedColumns[field] = header[idx];
    }
  }

  const metricFields = priority.filter((f) => f !== "date" && colIndex.has(f));
  if (!colIndex.has("date") || metricFields.length === 0) {
    const missing = [
      ...(!colIndex.has("date") ? ["a date column"] : []),
      ...(metricFields.length === 0
        ? ["at least one metric column (steps, resting heart rate, sleep, weight, or active calories)"]
        : []),
    ];
    errors.push(
      `Couldn't find ${missing.join(" and ")} in the header row (${header.filter(Boolean).join(", ") || "no headers"}). Nothing was imported.`
    );
    return { days: [], errors, warnings, detectedColumns, dataRows: Math.max(0, rows.length - 1) };
  }

  // Weight unit: explicit in the header wins; otherwise assume lb (US).
  const weightHeader = (detectedColumns.weight ?? "").toLowerCase();
  const weightIsKg = /kg|kilogram/.test(weightHeader);
  if (colIndex.has("weight") && !weightIsKg && !/lb|pound/.test(weightHeader)) {
    warnings.push("Weight column has no unit in its header — assumed pounds (lb).");
  }

  const cell = (cells: string[], field: HealthField): string => {
    const i = colIndex.get(field);
    return i == null ? "" : (cells[i] ?? "").trim();
  };
  const numOrNull = (raw: string, line: number, label: string): number | null => {
    if (!raw) return null;
    const n = parseLabNumber(raw);
    if (n == null) errors.push(`Line ${line}: ${label} value "${raw}" isn't a number.`);
    return n;
  };

  const byDate = new Map<string, ImportedHealthDay>();
  let dataRows = 0;
  for (const row of rows.slice(1)) {
    dataRows++;
    const rawDate = cell(row.cells, "date");
    const date = parseLabDate(rawDate);
    if (!date) {
      errors.push(`Line ${row.line}: couldn't read the date "${rawDate}".`);
      continue;
    }
    const sleepMin = numOrNull(cell(row.cells, "sleepMinutes"), row.line, "sleep");
    let sleepHours = numOrNull(cell(row.cells, "sleepHours"), row.line, "sleep");
    if (sleepHours == null && sleepMin != null) sleepHours = sleepMin / 60;
    // A bare "sleep" value over 24 is almost certainly minutes.
    if (sleepHours != null && sleepHours > 24) {
      sleepHours = sleepHours / 60;
      warnings.push(`Line ${row.line}: sleep value over 24 treated as minutes.`);
    }
    const rawWeight = numOrNull(cell(row.cells, "weight"), row.line, "weight");
    const day: ImportedHealthDay = {
      date,
      steps: numOrNull(cell(row.cells, "steps"), row.line, "steps"),
      restingHeartRate: numOrNull(cell(row.cells, "restingHeartRate"), row.line, "resting heart rate"),
      sleepHours,
      weightKg: rawWeight == null ? null : weightIsKg ? rawWeight : rawWeight / LB_PER_KG,
      activeCalories: numOrNull(cell(row.cells, "activeCalories"), row.line, "active calories"),
    };
    if (
      day.steps == null && day.restingHeartRate == null && day.sleepHours == null &&
      day.weightKg == null && day.activeCalories == null
    ) {
      warnings.push(`Line ${row.line}: no metric values for ${date} — row skipped.`);
      continue;
    }
    const existing = byDate.get(date);
    if (existing) {
      warnings.push(`Line ${row.line}: ${date} appears twice — kept the last non-empty values.`);
      byDate.set(date, {
        date,
        steps: day.steps ?? existing.steps,
        restingHeartRate: day.restingHeartRate ?? existing.restingHeartRate,
        sleepHours: day.sleepHours ?? existing.sleepHours,
        weightKg: day.weightKg ?? existing.weightKg,
        activeCalories: day.activeCalories ?? existing.activeCalories,
      });
    } else {
      byDate.set(date, day);
    }
  }

  if (dataRows === 0) errors.push("The file has a header row but no data rows.");
  const days = [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));
  if (days.length === 0 && errors.length === 0) {
    errors.push("No usable daily rows found in the file.");
  }
  return { days, errors, warnings, detectedColumns, dataRows };
}

/** Convert parsed rows to storable HealthDay records. */
export function toHealthDays(
  imported: ImportedHealthDay[],
  source: string,
  idFactory: () => string,
  now: string
): HealthDay[] {
  return imported.map((d) => ({
    id: idFactory(),
    date: d.date,
    steps: d.steps,
    restingHeartRate: d.restingHeartRate,
    sleepHours: d.sleepHours,
    weightKg: d.weightKg,
    activeCalories: d.activeCalories,
    source,
    createdAt: now,
    updatedAt: now,
  }));
}
