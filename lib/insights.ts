// ---------------------------------------------------------------------------
// Blood Work "review agent" v1 — rules-based, runs entirely in the browser
// over the panels already stored in the app. No data leaves the device.
//
// This is deliberately structured as a pure function
// (panels in -> findings out) so a true AI review can replace or augment
// these rules later. An in-app AI review would need an API key, a cost
// decision from Brian, and Supabase auth/owner-only storage first — until
// then, Muse can review exported Rythm/lab CSVs in chat.
//
// Safety rules for everything below: general information only, no
// diagnosis, no supplement dosing, no medication advice. Every finding
// points back to retesting and/or discussing with a clinician.
// ---------------------------------------------------------------------------

import { isOutOfRange, MARKER_TEMPLATES, type LabPanel, type Marker } from "./lifestyle";

export type InsightSeverity = "urgent" | "discuss" | "watch" | "info";

export interface InsightFinding {
  id: string;
  severity: InsightSeverity;
  title: string;
  detail: string;
  action: string;
}

export interface InsightsResult {
  findings: InsightFinding[];
  panelCount: number;
  latestDate: string | null;
  daysSinceLatest: number | null;
  outOfRangeCount: number;
  inRangeCount: number;
}

export const INSIGHTS_DISCLAIMER =
  "Automated rules-based review for personal tracking only — not medical " +
  "advice and not a diagnosis. Reference ranges vary by lab, age, and sex; " +
  "always use the range on your actual report. Discuss results and next " +
  "steps with your doctor. If a value looks severely abnormal or you feel " +
  "unwell, seek care promptly.";

const SEVERITY_ORDER: Record<InsightSeverity, number> = {
  urgent: 0,
  discuss: 1,
  watch: 2,
  info: 3,
};

function fmtValue(m: Marker): string {
  return `${m.value}${m.unit ? ` ${m.unit}` : ""}`;
}

function fmtRange(m: Marker): string {
  if (m.refLow != null && m.refHigh != null) return `${m.refLow}–${m.refHigh}${m.unit ? ` ${m.unit}` : ""}`;
  if (m.refHigh != null) return `under ${m.refHigh}${m.unit ? ` ${m.unit}` : ""}`;
  if (m.refLow != null) return `over ${m.refLow}${m.unit ? ` ${m.unit}` : ""}`;
  return "no reference range stored";
}

function pctChange(from: number, to: number): number | null {
  if (from === 0) return null;
  return ((to - from) / Math.abs(from)) * 100;
}

function fmtPct(p: number): string {
  const sign = p > 0 ? "+" : "";
  return `${sign}${p.toFixed(Math.abs(p) < 10 ? 1 : 0)}%`;
}

// General, category-level lifestyle context. Information only — never a
// prescription, dose, or diagnosis.
function categoryAction(name: string): string {
  const n = name.toLowerCase();
  if (/cholesterol|ldl|hdl|triglyceride|apob|lipoprotein/.test(n))
    return "General levers people discuss with their clinician: regular aerobic exercise, fiber-rich whole foods, limiting alcohol and added sugars, sleep, and not smoking. Ask whether and when to retest a fasting lipid panel.";
  if (/glucose|a1c|insulin/.test(n))
    return "General levers: regular exercise (including after meals), sleep, limiting sugary drinks and refined carbs, and weight management if relevant. Ask your clinician about retest timing and whether fasting matters for the next draw.";
  if (/alt|ast|ggt|bilirubin|albumin|liver/.test(n))
    return "Worth reviewing with your clinician: alcohol intake, recent hard training, illness, and any medications or supplements that can affect liver markers. Ask about a repeat test to see if it settles.";
  if (/creatinine|egfr|bun|urea|kidney/.test(n))
    return "Hydration, recent intense exercise, creatine supplements, and high protein intake can move kidney markers. Ask your clinician whether a repeat, well-hydrated draw makes sense.";
  if (/tsh|t3|t4|thyroid/.test(n))
    return "Thyroid markers are usually interpreted together and repeated before conclusions. Ask your clinician whether a fuller thyroid panel or a timed retest is appropriate.";
  if (/vitamin d|b12|folate|iron|ferritin/.test(n))
    return "Sun exposure, diet, and absorption all play a role. Talk to your clinician before starting or changing any supplement, and ask when to recheck.";
  if (/testosterone|estradiol|dhea|cortisol|hormone/.test(n))
    return "Sleep, stress, alcohol, energy intake, and time of day of the draw all affect hormone markers. Morning retests are commonly used — ask your clinician what timing they want.";
  if (/crp|inflammation|esr/.test(n))
    return "Recent illness, injury, or hard training can raise inflammation markers temporarily. Note anything like that around the draw date and ask about retesting when fully recovered.";
  if (/hemoglobin|hematocrit|wbc|white|platelet|rbc|red/.test(n))
    return "Blood-count markers have many possible influences, including hydration, altitude, illness, and training. Review the full panel with your clinician rather than a single value.";
  if (/sodium|potassium|calcium|magnesium|chloride|electrolyte/.test(n))
    return "Electrolytes shift with hydration, sweating, diet, and medications. Ask your clinician whether a repeat draw is needed before changing anything.";
  return "Note anything that could affect the result (fasting, illness, hard training, alcohol, new medications or supplements) and discuss it, plus retest timing, with your clinician.";
}

// Aliases so imported names ("LDL-C", "HbA1c") still match the common list.
const COMMON_ALIASES: Record<string, string[]> = {
  "total cholesterol": ["total cholesterol", "cholesterol total", "cholesterol"],
  "ldl cholesterol": ["ldl", "ldl cholesterol", "ldl-c", "ldl chol"],
  "hdl cholesterol": ["hdl", "hdl cholesterol", "hdl-c", "hdl chol"],
  triglycerides: ["triglycerides", "triglyceride", "tg"],
  "glucose (fasting)": ["glucose", "fasting glucose", "glucose fasting"],
  "hemoglobin a1c": ["a1c", "hba1c", "hemoglobin a1c", "glycated hemoglobin"],
  "testosterone (total)": ["testosterone", "total testosterone", "testosterone total"],
  "vitamin d 25-oh": ["vitamin d", "25-oh vitamin d", "vitamin d 25-oh", "25 hydroxyvitamin d"],
  tsh: ["tsh"],
  creatinine: ["creatinine"],
  alt: ["alt", "alanine aminotransferase"],
  ast: ["ast", "aspartate aminotransferase"],
};

interface MarkerPoint {
  date: string;
  marker: Marker;
}

export function analyzePanels(panels: LabPanel[], todayISODate: string): InsightsResult {
  const sorted = [...panels].sort((a, b) => a.date.localeCompare(b.date));
  const latest = sorted[sorted.length - 1] ?? null;
  const findings: InsightFinding[] = [];

  let daysSinceLatest: number | null = null;
  if (latest) {
    const ms =
      new Date(`${todayISODate}T00:00:00`).getTime() -
      new Date(`${latest.date}T00:00:00`).getTime();
    daysSinceLatest = Math.round(ms / 86_400_000);
  }

  if (!latest) {
    return {
      findings: [
        {
          id: "no-panels",
          severity: "info",
          title: "No lab panels to review yet",
          detail: "Import a Rythm/lab CSV or add a panel manually and this review will summarize it.",
          action: "Export from Rythm (Dashboard → Health Records → Download All → CSV) and import it above.",
        },
      ],
      panelCount: 0,
      latestDate: null,
      daysSinceLatest: null,
      outOfRangeCount: 0,
      inRangeCount: 0,
    };
  }

  // History per marker (case-insensitive name), oldest first.
  const history = new Map<string, { name: string; points: MarkerPoint[] }>();
  for (const p of sorted) {
    for (const m of p.markers) {
      if (m.value == null) continue;
      const key = m.name.trim().toLowerCase();
      const entry = history.get(key) ?? { name: m.name.trim(), points: [] };
      entry.points.push({ date: p.date, marker: m });
      history.set(key, entry);
    }
  }

  const latestMarkers = latest.markers.filter((m) => m.value != null);
  const outOfRange = latestMarkers.filter(isOutOfRange);
  const inRange = latestMarkers.filter((m) => !isOutOfRange(m));

  // --- Out of range on the latest panel ------------------------------------
  for (const m of outOfRange) {
    const value = m.value as number;
    const severelyHigh = m.refHigh != null && m.refHigh > 0 && value >= m.refHigh * 2;
    const severelyLow = m.refLow != null && m.refLow > 0 && value <= m.refLow * 0.5;
    if (severelyHigh || severelyLow) {
      findings.push({
        id: `severe-${m.name.toLowerCase()}`,
        severity: "urgent",
        title: `${m.name} is far outside its reference range`,
        detail: `Latest ${fmtValue(m)} vs reference ${fmtRange(m)} (${latest.date}). A single value can be affected by lab or collection issues, but a gap this large should not wait for a routine retest.`,
        action:
          "Contact your clinician promptly to review this result — today if you have symptoms. If you feel seriously unwell, seek urgent care. Do not try to correct it on your own.",
      });
    } else {
      findings.push({
        id: `out-${m.name.toLowerCase()}`,
        severity: "discuss",
        title: `${m.name} out of range`,
        detail: `Latest ${fmtValue(m)} vs reference ${fmtRange(m)} (${latest.date}).`,
        action: categoryAction(m.name),
      });
    }
  }

  // --- Approaching a range edge (in range, within 10% of a bound) ----------
  for (const m of inRange) {
    const value = m.value as number;
    let edge: string | null = null;
    if (m.refHigh != null && m.refHigh !== 0) {
      const margin = Math.abs(m.refHigh) * 0.1;
      if (value >= m.refHigh - margin) edge = `close to the top of its range (${fmtRange(m)})`;
    }
    if (!edge && m.refLow != null && m.refLow !== 0) {
      const margin = Math.abs(m.refLow) * 0.1;
      if (value <= m.refLow + margin) edge = `close to the bottom of its range (${fmtRange(m)})`;
    }
    if (edge) {
      findings.push({
        id: `edge-${m.name.toLowerCase()}`,
        severity: "watch",
        title: `${m.name} is in range but ${edge}`,
        detail: `Latest ${fmtValue(m)} (${latest.date}). Small day-to-day variation could tip it either way.`,
        action: categoryAction(m.name),
      });
    }
  }

  // --- Trends across panels --------------------------------------------------
  for (const { name, points } of history.values()) {
    if (points.length < 2) continue;
    const first = points[0];
    const last = points[points.length - 1];
    const prev = points[points.length - 2];
    const overall = pctChange(first.marker.value as number, last.marker.value as number);
    const recent = pctChange(prev.marker.value as number, last.marker.value as number);
    const parts: string[] = [];
    if (overall != null && Math.abs(overall) >= 10 && points.length > 2) {
      parts.push(
        `${fmtValue(first.marker)} (${first.date}) → ${fmtValue(last.marker)} (${last.date}), ${fmtPct(overall)} overall`
      );
    }
    if (recent != null && Math.abs(recent) >= 10) {
      parts.push(
        `last two panels ${fmtValue(prev.marker)} (${prev.date}) → ${fmtValue(last.marker)} (${last.date}), ${fmtPct(recent)}`
      );
    }
    if (parts.length > 0) {
      findings.push({
        id: `trend-${name.toLowerCase()}`,
        severity: "watch",
        title: `${name} is trending ${((recent ?? overall) as number) > 0 ? "up" : "down"}`,
        detail: parts.join("; ") + ".",
        action:
          "A trend is usually more informative than one value. Note changes in training, diet, sleep, illness, or medications over that period and review the direction with your clinician.",
      });
    }
  }

  // --- Missing common markers on the latest panel ----------------------------
  const latestNames = new Set(latestMarkers.map((m) => m.name.trim().toLowerCase()));
  const missing = MARKER_TEMPLATES.filter((t) => {
    const aliases = COMMON_ALIASES[t.name.toLowerCase()] ?? [t.name.toLowerCase()];
    return !aliases.some((a) => latestNames.has(a));
  }).map((t) => t.name);
  if (missing.length > 0 && latestMarkers.length > 0) {
    findings.push({
      id: "missing-common",
      severity: "info",
      title: `${missing.length} common marker${missing.length === 1 ? "" : "s"} not in the latest panel`,
      detail: `Not present on ${latest.date}: ${missing.join(", ")}. Panels differ — this only matters if you expected them.`,
      action: "If you want a fuller picture next draw, ask your clinician which of these are worth including for you.",
    });
  }

  // --- Panel recency -----------------------------------------------------------
  if (daysSinceLatest != null && daysSinceLatest < 0) {
    findings.push({
      id: "future-panel",
      severity: "watch",
      title: "Latest panel is dated in the future",
      detail: `Latest panel date is ${latest.date}. That is usually a typo or import issue.`,
      action: "Check the panel date and edit it if needed so trends and recency stay accurate.",
    });
  } else if (daysSinceLatest != null && daysSinceLatest > 365) {
    findings.push({
      id: "stale-panel",
      severity: "discuss",
      title: "Latest panel is over a year old",
      detail: `Most recent panel: ${latest.date} (${daysSinceLatest} days ago). Old results may no longer reflect your current health.`,
      action: "Consider scheduling a new draw and discussing with your clinician which markers to include.",
    });
  } else if (daysSinceLatest != null && daysSinceLatest > 180) {
    findings.push({
      id: "aging-panel",
      severity: "info",
      title: "Latest panel is over 6 months old",
      detail: `Most recent panel: ${latest.date} (${daysSinceLatest} days ago).`,
      action: "If you track these markers regularly, a retest in the coming months would keep the trend current — confirm timing with your clinician.",
    });
  }

  if (findings.length === 0) {
    findings.push({
      id: "all-clear",
      severity: "info",
      title: "Nothing flagged in the latest panel",
      detail: `All ${latestMarkers.length} markers on ${latest.date} are within their stored reference ranges, with no large trends.`,
      action: "Keep doing what you're doing and retest on whatever schedule you and your clinician agree on.",
    });
  }

  findings.sort(
    (a, b) =>
      SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
      a.title.localeCompare(b.title)
  );

  return {
    findings,
    panelCount: sorted.length,
    latestDate: latest.date,
    daysSinceLatest,
    outOfRangeCount: outOfRange.length,
    inRangeCount: inRange.length,
  };
}
