// ---------------------------------------------------------------------------
// Lab-results CSV import (Rythm Health export + generic lab CSVs).
// Pure parsing/merge logic — no React, no storage — so it can be unit-tested
// in Node. The Blood Work UI (components/BloodCsvImport.tsx) owns file
// reading, preview, and saving through the existing usePanels() hook.
// ---------------------------------------------------------------------------

import type { LabPanel, Marker } from "./lifestyle";

export interface ImportedMarker {
  name: string;
  value: number;
  unit: string;
  refLow: number | null;
  refHigh: number | null;
}

export interface ImportedPanel {
  date: string; // YYYY-MM-DD
  lab: string; // from a lab/source column, "" if the file has none
  markers: ImportedMarker[];
}

export interface LabCsvParseResult {
  panels: ImportedPanel[]; // grouped by date (+ lab), newest date first
  /** Fatal + per-row problems. If non-empty, the UI must save nothing. */
  errors: string[];
  /** Non-blocking notes (e.g. duplicate rows inside the file). */
  warnings: string[];
  /** Header text matched for each field, for display/debugging. */
  detectedColumns: Partial<Record<LabField, string>>;
  dataRows: number; // non-empty rows under the header
}

export type LabField =
  | "date" | "marker" | "value" | "unit" | "refLow" | "refHigh" | "refRange" | "lab";

// Header variants, compared after normalizing (lowercase, alphanumerics only),
// so "Collection Date", "collection_date" and "COLLECTIONDATE" all match.
const HEADER_VARIANTS: Record<LabField, string[]> = {
  date: [
    "date", "collectiondate", "collecteddate", "collected", "sampledate",
    "testdate", "resultdate", "reportdate", "drawdate", "servicedate", "datetime",
  ],
  marker: [
    "biomarker", "marker", "test", "testname", "name", "analyte",
    "component", "labtest", "measurement", "resultname",
  ],
  value: [
    "value", "result", "resultvalue", "numericvalue", "reading",
    "concentration", "level", "amount",
  ],
  unit: ["unit", "units", "uom", "unitofmeasure"],
  refLow: [
    "referencelow", "rangelow", "min", "low", "reflow", "referencerangelow",
    "lowerlimit", "referencemin", "normalmin", "lowrange",
  ],
  refHigh: [
    "referencehigh", "rangehigh", "max", "high", "refhigh", "referencerangehigh",
    "upperlimit", "referencemax", "normalmax", "highrange",
  ],
  refRange: [
    "referencerange", "refrange", "range", "normalrange", "referencerangeunits",
    "expectedrange",
  ],
  lab: ["lab", "laboratory", "source", "provider", "labname", "facility"],
};

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, "");
}

// ---------------------------------------------------------------------------
// CSV tokenizer: quoted fields, "" escapes, commas/newlines inside quotes,
// CRLF, BOM. Delimiter auto-detected (comma / semicolon / tab) from the
// first line, counting only delimiters outside quotes.
// ---------------------------------------------------------------------------

export interface CsvRow {
  cells: string[];
  line: number; // 1-based line where the row starts (for error messages)
}

function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r\n|\r|\n/, 1)[0] ?? "";
  const counts: Record<string, number> = { ",": 0, ";": 0, "\t": 0 };
  let inQuotes = false;
  for (const ch of firstLine) {
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes && ch in counts) counts[ch]++;
  }
  let best = ",";
  for (const d of [";", "\t"]) if (counts[d] > counts[best]) best = d;
  return best;
}

export function parseCsvRows(text: string): CsvRow[] {
  const src = text.replace(/^\uFEFF/, "");
  const delim = detectDelimiter(src);
  const rows: CsvRow[] = [];
  let cells: string[] = [];
  let cell = "";
  let inQuotes = false;
  let line = 1;
  let rowStartLine = 1;
  let cellStarted = false; // distinguishes a trailing empty line from a row

  const endCell = () => { cells.push(cell); cell = ""; cellStarted = false; };
  const endRow = () => {
    endCell();
    rows.push({ cells, line: rowStartLine });
    cells = [];
  };

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') { cell += '"'; i++; }
        else inQuotes = false;
      } else {
        if (ch === "\n") line++;
        cell += ch;
      }
      continue;
    }
    if (ch === '"' && cell.trim() === "") {
      inQuotes = true;
      cell = "";
      cellStarted = true;
    } else if (ch === delim) {
      endCell();
      cellStarted = true;
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      endRow();
      line++;
      rowStartLine = line;
    } else {
      cell += ch;
      cellStarted = true;
    }
  }
  if (inQuotes || cellStarted || cells.length > 0) endRow();
  return rows;
}

// ---------------------------------------------------------------------------
// Field parsing
// ---------------------------------------------------------------------------

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

function isoIfValid(y: number, m: number, d: number): string | null {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** Accepts YYYY-MM-DD, ISO datetimes, MM/DD/YYYY, M/D/YY, YYYY/MM/DD,
 *  "Jan 5, 2026", "5 Jan 2026", "05-Jan-2026". Returns YYYY-MM-DD or null. */
export function parseLabDate(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/);
  if (m) return isoIfValid(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})/);
  if (m) return isoIfValid(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/); // US MM/DD/YYYY
  if (m) {
    let y = +m[3];
    if (y < 100) y += y <= 69 ? 2000 : 1900;
    return isoIfValid(y, +m[1], +m[2]);
  }
  m = s.match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/);
  if (m && MONTHS[m[1].toLowerCase()]) return isoIfValid(+m[3], MONTHS[m[1].toLowerCase()], +m[2]);
  m = s.match(/^(\d{1,2})(?:st|nd|rd|th)?[-\s]([A-Za-z]{3,9})\.?[-\s,]+(\d{4})/);
  if (m && MONTHS[m[2].toLowerCase()]) return isoIfValid(+m[3], MONTHS[m[2].toLowerCase()], +m[1]);
  return null;
}

/** "1,234.5" / "<5" / "> 40" / "5.6%" -> number; null if not numeric. */
export function parseLabNumber(raw: string): number | null {
  const s = raw.trim().replace(/,/g, "").replace(/^[<>≤≥]=?\s*/, "").replace(/%$/, "").trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Combined range cell: "70 - 99", "70–99", "70 to 99", "< 200", ">40", "≤5.6". */
export function parseReferenceRange(raw: string): { refLow: number | null; refHigh: number | null } {
  const s = raw.trim();
  if (!s) return { refLow: null, refHigh: null };
  const num = "(-?\\d[\\d,]*(?:\\.\\d+)?)";
  let m = s.match(new RegExp(`^${num}\\s*(?:-|–|—|to)\\s*${num}`));
  if (m) return { refLow: parseLabNumber(m[1]), refHigh: parseLabNumber(m[2]) };
  m = s.match(new RegExp(`^(?:<|≤)\\s*=?\\s*${num}`));
  if (m) return { refLow: null, refHigh: parseLabNumber(m[1]) };
  m = s.match(new RegExp(`^(?:>|≥)\\s*=?\\s*${num}`));
  if (m) return { refLow: parseLabNumber(m[1]), refHigh: null };
  return { refLow: null, refHigh: null };
}

export function markerOutOfRange(m: { value: number | null; refLow: number | null; refHigh: number | null }): boolean {
  if (m.value == null) return false;
  if (m.refLow != null && m.value < m.refLow) return true;
  if (m.refHigh != null && m.value > m.refHigh) return true;
  return false;
}

// ---------------------------------------------------------------------------
// Whole-file parse
// ---------------------------------------------------------------------------

export interface ParseOptions {
  /** Used for rows with no date (or files with no date column). YYYY-MM-DD. */
  fallbackDate?: string;
  /** Lab label for panels when the file has no lab column. */
  defaultLab?: string;
}

export function parseLabCsv(text: string, opts: ParseOptions = {}): LabCsvParseResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const rows = parseCsvRows(text).filter((r) => r.cells.some((c) => c.trim() !== ""));
  if (rows.length === 0) {
    return { panels: [], errors: ["The file is empty."], warnings, detectedColumns: {}, dataRows: 0 };
  }

  const header = rows[0].cells.map((c) => c.trim());
  const colIndex = new Map<LabField, number>();
  const detectedColumns: Partial<Record<LabField, string>> = {};
  // Match in a fixed priority so e.g. "Reference Range" wins refRange and
  // "Result" can't be claimed by two fields.
  const priority: LabField[] = ["refRange", "refLow", "refHigh", "date", "marker", "value", "unit", "lab"];
  const claimed = new Set<number>();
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

  const missing: string[] = [];
  if (!colIndex.has("marker")) missing.push("a marker/biomarker/test name column");
  if (!colIndex.has("value")) missing.push("a value/result column");
  if (!colIndex.has("date") && !opts.fallbackDate) {
    missing.push("a date/collection date column (or pick a fallback date below)");
  }
  if (missing.length > 0) {
    errors.push(
      `Couldn't find ${missing.join(" and ")} in the header row (${header.filter(Boolean).join(", ") || "no headers"}). ` +
      "Nothing was imported."
    );
    return { panels: [], errors, warnings, detectedColumns, dataRows: Math.max(0, rows.length - 1) };
  }

  const cell = (r: CsvRow, field: LabField): string => {
    const i = colIndex.get(field);
    return i == null ? "" : (r.cells[i] ?? "").trim();
  };

  // Group by date + lab; within a group, a repeated marker keeps the last row.
  const groups = new Map<string, ImportedPanel>();
  const seenInGroup = new Map<string, Map<string, number>>(); // group -> marker key -> index
  let dataRows = 0;

  for (const row of rows.slice(1)) {
    dataRows++;
    const name = cell(row, "marker");
    const rawValue = cell(row, "value");
    const rawDate = cell(row, "date");
    const date = rawDate ? parseLabDate(rawDate) : (opts.fallbackDate ?? null);
    const value = parseLabNumber(rawValue);

    if (!name) { errors.push(`Line ${row.line}: missing marker name.`); continue; }
    if (!date) {
      errors.push(rawDate
        ? `Line ${row.line}: couldn't read the date "${rawDate}" for ${name}.`
        : `Line ${row.line}: no date for ${name} and no fallback date picked.`);
      continue;
    }
    if (value == null) {
      errors.push(`Line ${row.line}: value "${rawValue}" for ${name} isn't a number.`);
      continue;
    }

    let refLow = parseLabNumber(cell(row, "refLow"));
    let refHigh = parseLabNumber(cell(row, "refHigh"));
    if (refLow == null && refHigh == null && colIndex.has("refRange")) {
      ({ refLow, refHigh } = parseReferenceRange(cell(row, "refRange")));
    }

    const lab = cell(row, "lab") || (opts.defaultLab ?? "").trim();
    const groupKey = `${date}|${lab.toLowerCase()}`;
    let panel = groups.get(groupKey);
    if (!panel) {
      panel = { date, lab, markers: [] };
      groups.set(groupKey, panel);
      seenInGroup.set(groupKey, new Map());
    }
    const marker: ImportedMarker = { name, value, unit: cell(row, "unit"), refLow, refHigh };
    const seen = seenInGroup.get(groupKey)!;
    const markerKey = name.toLowerCase();
    const existingIdx = seen.get(markerKey);
    if (existingIdx != null) {
      panel.markers[existingIdx] = marker;
      warnings.push(`Line ${row.line}: ${name} appears twice for ${date} — kept the last row.`);
    } else {
      seen.set(markerKey, panel.markers.length);
      panel.markers.push(marker);
    }
  }

  if (dataRows === 0) errors.push("The file has a header row but no result rows.");
  const panels = [...groups.values()].sort((a, b) => b.date.localeCompare(a.date));
  return { panels, errors, warnings, detectedColumns, dataRows };
}

// ---------------------------------------------------------------------------
// Merge into existing panels
// ---------------------------------------------------------------------------

export type DuplicateMode = "skip" | "replace";

export interface MergeStats {
  panelsAdded: number;
  panelsUpdated: number;
  markersAdded: number;
  markersReplaced: number;
  markersSkipped: number; // duplicates skipped (skip mode)
  duplicates: number; // imported markers that already exist on that date
}

export interface MergeResult {
  /** New/changed panels only — save each via usePanels().save(). */
  changedPanels: LabPanel[];
  stats: MergeStats;
}

function defaultId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Merge imported panels into existing ones. A duplicate is the same marker
 * name (case-insensitive) already present on any panel with the same date.
 * - skip: duplicates are left untouched.
 * - replace: the existing marker's value/unit/range are overwritten in place
 *   (keeping its id and panel).
 * New markers for a date that already has a panel are appended to that panel
 * (preferring one whose lab matches); otherwise a new panel is created.
 * Pure: `existing` is not mutated.
 */
export function mergeImportedPanels(
  existing: LabPanel[],
  imported: ImportedPanel[],
  mode: DuplicateMode,
  opts: { now?: string; idFactory?: () => string } = {}
): MergeResult {
  const now = opts.now ?? new Date().toISOString();
  const newId = opts.idFactory ?? defaultId;
  const stats: MergeStats = {
    panelsAdded: 0, panelsUpdated: 0, markersAdded: 0,
    markersReplaced: 0, markersSkipped: 0, duplicates: 0,
  };

  // Working copies keyed by panel id, so we only return what changed.
  const working = new Map<string, LabPanel>();
  const touched = new Set<string>();
  const getWorking = (p: LabPanel): LabPanel => {
    let w = working.get(p.id);
    if (!w) {
      w = { ...p, markers: p.markers.map((m) => ({ ...m })) };
      working.set(p.id, w);
    }
    return w;
  };
  const allPanels = (): LabPanel[] => {
    const byId = new Map(existing.map((p) => [p.id, working.get(p.id) ?? p]));
    for (const [id, w] of working) if (!byId.has(id)) byId.set(id, w);
    return [...byId.values()];
  };

  for (const imp of imported) {
    for (const im of imp.markers) {
      const sameDate = allPanels().filter((p) => p.date === imp.date);
      const dupPanel = sameDate.find((p) =>
        p.markers.some((m) => m.name.trim().toLowerCase() === im.name.trim().toLowerCase())
      );
      if (dupPanel) {
        stats.duplicates++;
        if (mode === "skip") { stats.markersSkipped++; continue; }
        const w = getWorking(dupPanel);
        const idx = w.markers.findIndex(
          (m) => m.name.trim().toLowerCase() === im.name.trim().toLowerCase()
        );
        w.markers[idx] = { ...im, id: w.markers[idx].id };
        w.updatedAt = now;
        touched.add(w.id);
        stats.markersReplaced++;
        continue;
      }
      // Append to an existing panel for that date (lab match preferred).
      const target =
        sameDate.find((p) => imp.lab && p.lab.trim().toLowerCase() === imp.lab.trim().toLowerCase()) ??
        sameDate[0];
      const marker: Marker = { ...im, id: newId() };
      if (target) {
        const w = getWorking(target);
        w.markers.push(marker);
        w.updatedAt = now;
        touched.add(w.id);
      } else {
        const panel: LabPanel = {
          id: newId(), date: imp.date, lab: imp.lab, notes: "",
          markers: [marker], createdAt: now, updatedAt: now,
        };
        working.set(panel.id, panel);
        touched.add(panel.id);
        stats.panelsAdded++;
      }
      stats.markersAdded++;
    }
  }

  const existingIds = new Set(existing.map((p) => p.id));
  stats.panelsUpdated = [...touched].filter((id) => existingIds.has(id)).length;
  return { changedPanels: [...touched].map((id) => working.get(id)!), stats };
}

/** How many imported markers already exist (same date + marker name). */
export function countDuplicates(existing: LabPanel[], imported: ImportedPanel[]): number {
  let n = 0;
  for (const imp of imported) {
    const names = new Set(
      existing.filter((p) => p.date === imp.date)
        .flatMap((p) => p.markers.map((m) => m.name.trim().toLowerCase()))
    );
    for (const m of imp.markers) if (names.has(m.name.trim().toLowerCase())) n++;
  }
  return n;
}
