"use client";
import { useMemo, useRef, useState } from "react";
import { LabPanel, fmtDate, isOutOfRange } from "@/lib/lifestyle";
import {
  DuplicateMode, LabCsvParseResult, countDuplicates,
  mergeImportedPanels, parseLabCsv,
} from "@/lib/labCsv";

const input = "rounded-xl border border-stone-300 bg-white px-3 py-2";

function refText(low: number | null, high: number | null): string {
  if (low != null && high != null) return `${low}–${high}`;
  if (high != null) return `< ${high}`;
  if (low != null) return `> ${low}`;
  return "—";
}

interface Props {
  panels: LabPanel[];
  /** Save each new/changed panel (usePanels().save, one call per panel). */
  onSavePanels: (panels: LabPanel[]) => void;
}

export default function BloodCsvImport({ panels, onSavePanels }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [rawText, setRawText] = useState<string | null>(null);
  const [fileError, setFileError] = useState("");
  const [labLabel, setLabLabel] = useState("Rythm");
  const [fallbackDate, setFallbackDate] = useState("");
  const [mode, setMode] = useState<DuplicateMode>("skip");
  const [savedMsg, setSavedMsg] = useState("");

  // Re-parse when the fallback date / lab label change, so the preview
  // always matches what Confirm would save.
  const result: LabCsvParseResult | null = useMemo(() => {
    if (rawText == null) return null;
    try {
      return parseLabCsv(rawText, {
        fallbackDate: fallbackDate || undefined,
        defaultLab: labLabel,
      });
    } catch {
      return {
        panels: [], warnings: [], detectedColumns: {}, dataRows: 0,
        errors: ["That file couldn't be read as CSV. Nothing was imported."],
      };
    }
  }, [rawText, fallbackDate, labLabel]);

  const duplicates = useMemo(
    () => (result ? countDuplicates(panels, result.panels) : 0),
    [result, panels]
  );
  const markerTotal = result?.panels.reduce((n, p) => n + p.markers.length, 0) ?? 0;
  const canSave = !!result && result.errors.length === 0 && markerTotal > 0;

  async function onFile(file: File | undefined) {
    setSavedMsg("");
    setFileError("");
    setRawText(null);
    setFileName(file?.name ?? "");
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setFileError("That file is over 5 MB — a lab-results CSV should be far smaller. Nothing was imported.");
      return;
    }
    try {
      setRawText(await file.text());
    } catch {
      setFileError("Couldn't read that file. Nothing was imported.");
    }
  }

  function clear() {
    setRawText(null);
    setFileName("");
    setFileError("");
    if (fileRef.current) fileRef.current.value = "";
  }

  function confirm() {
    if (!result || !canSave) return;
    const { changedPanels, stats } = mergeImportedPanels(panels, result.panels, mode);
    onSavePanels(changedPanels);
    const parts = [
      stats.markersAdded > 0 ? `${stats.markersAdded} marker${stats.markersAdded === 1 ? "" : "s"} added` : "",
      stats.markersReplaced > 0 ? `${stats.markersReplaced} replaced` : "",
      stats.markersSkipped > 0 ? `${stats.markersSkipped} duplicate${stats.markersSkipped === 1 ? "" : "s"} skipped` : "",
      stats.panelsAdded > 0 ? `${stats.panelsAdded} new panel${stats.panelsAdded === 1 ? "" : "s"}` : "",
      stats.panelsUpdated > 0 ? `${stats.panelsUpdated} existing panel${stats.panelsUpdated === 1 ? "" : "s"} updated` : "",
    ].filter(Boolean);
    setSavedMsg(`Import saved: ${parts.join(", ") || "no changes"}.`);
    clear();
  }

  const existingNamesByDate = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const p of panels) {
      const set = map.get(p.date) ?? new Set<string>();
      for (const m of p.markers) set.add(m.name.trim().toLowerCase());
      map.set(p.date, set);
    }
    return map;
  }, [panels]);

  return (
    <section className="rounded-2xl bg-white border border-stone-200 p-4 mb-6">
      <h2 className="font-semibold text-lg">Import results (CSV)</h2>
      <p className="text-sm text-stone-600 mt-1">
        From Rythm: open your Rythm dashboard → <strong>Health Records</strong> →{" "}
        <strong>Download All</strong> → choose <strong>CSV</strong>, then pick that file here.
        Generic lab CSVs work too — columns for date, marker/biomarker, value/result,
        unit, and reference low/high (or a combined reference range) are detected
        automatically. You&apos;ll preview everything before anything is saved.
      </p>
      <p className="text-sm text-stone-600 mt-1">
        Privacy: the file is read only in this browser and imported results stay in
        this browser&apos;s local storage until Supabase owner-only storage is set up.
        Nothing is uploaded.
      </p>

      <div className="flex flex-wrap items-end gap-3 mt-4">
        <div>
          <label className="block text-sm font-medium mb-1" htmlFor="csv-file">CSV file</label>
          <input
            id="csv-file" ref={fileRef} type="file" accept=".csv,text/csv"
            className="block text-sm"
            onChange={(e) => void onFile(e.target.files?.[0])}
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1" htmlFor="csv-lab">Lab label</label>
          <input id="csv-lab" value={labLabel} onChange={(e) => setLabLabel(e.target.value)}
            className={`${input} w-32`} placeholder="e.g. Rythm" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1" htmlFor="csv-fallback-date">
            Date if file has none
          </label>
          <input id="csv-fallback-date" type="date" value={fallbackDate}
            onChange={(e) => setFallbackDate(e.target.value)} className={input} />
        </div>
      </div>

      {savedMsg && (
        <p role="status" className="rounded-xl bg-green-50 border border-green-200 p-3 text-sm text-green-800 mt-4">
          {savedMsg}
        </p>
      )}
      {fileError && (
        <p role="alert" className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-800 mt-4">
          {fileError}
        </p>
      )}

      {result && (
        <div className="mt-4">
          <p className="text-sm font-medium">
            Preview{fileName ? ` — ${fileName}` : ""}: {result.panels.length} panel
            {result.panels.length === 1 ? "" : "s"}, {markerTotal} marker
            {markerTotal === 1 ? "" : "s"}
            {Object.keys(result.detectedColumns).length > 0 && (
              <span className="text-stone-500 font-normal">
                {" "}· columns detected: {Object.values(result.detectedColumns).join(", ")}
              </span>
            )}
          </p>

          {result.errors.length > 0 && (
            <div role="alert" className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-800 mt-3">
              <p className="font-medium">
                This file has problems, so nothing will be saved. Fix the file and pick it again:
              </p>
              <ul className="list-disc pl-5 mt-1 space-y-0.5">
                {result.errors.slice(0, 20).map((e, i) => <li key={i}>{e}</li>)}
                {result.errors.length > 20 && <li>…and {result.errors.length - 20} more.</li>}
              </ul>
            </div>
          )}
          {result.warnings.length > 0 && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900 mt-3">
              <ul className="list-disc pl-5 space-y-0.5">
                {result.warnings.slice(0, 10).map((w, i) => <li key={i}>{w}</li>)}
                {result.warnings.length > 10 && <li>…and {result.warnings.length - 10} more.</li>}
              </ul>
            </div>
          )}

          {result.panels.map((p) => (
            <div key={`${p.date}|${p.lab}`} className="mt-4">
              <h3 className="font-semibold text-sm">
                {fmtDate(p.date)}
                {p.lab && <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-normal ml-2">{p.lab}</span>}
                <span className="text-stone-500 font-normal ml-2">
                  {p.markers.length} marker{p.markers.length === 1 ? "" : "s"}
                </span>
              </h3>
              <ul className="rounded-xl border border-stone-200 divide-y divide-stone-100 mt-2">
                {p.markers.map((m) => {
                  const out = isOutOfRange({ ...m, id: "" });
                  const dup = existingNamesByDate.get(p.date)?.has(m.name.trim().toLowerCase());
                  return (
                    <li key={m.name} className="px-3 py-2 flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-medium">{m.name}</span>
                      {out && (
                        <span className="rounded-full bg-red-100 text-red-800 px-2 py-0.5 text-xs font-medium">
                          Out of range
                        </span>
                      )}
                      {dup && (
                        <span className="rounded-full bg-amber-100 text-amber-900 px-2 py-0.5 text-xs font-medium">
                          Already saved for this date
                        </span>
                      )}
                      <span className={`ml-auto ${out ? "text-red-700 font-semibold" : ""}`}>
                        {m.value}{m.unit ? ` ${m.unit}` : ""}
                      </span>
                      <span className="text-stone-500">
                        ref {refText(m.refLow, m.refHigh)}{m.unit ? ` ${m.unit}` : ""}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}

          {markerTotal > 0 && (
            <fieldset className="mt-4">
              <legend className="text-sm font-medium">
                Duplicates{duplicates > 0
                  ? ` — ${duplicates} marker${duplicates === 1 ? "" : "s"} already saved on the same date`
                  : " — none found"}
              </legend>
              <div className="flex flex-wrap gap-4 mt-1 text-sm">
                <label className="flex items-center gap-1.5">
                  <input type="radio" name="csv-dup-mode" value="skip"
                    checked={mode === "skip"} onChange={() => setMode("skip")} />
                  Skip duplicates (keep what&apos;s saved)
                </label>
                <label className="flex items-center gap-1.5">
                  <input type="radio" name="csv-dup-mode" value="replace"
                    checked={mode === "replace"} onChange={() => setMode("replace")} />
                  Replace duplicates with the file&apos;s values
                </label>
              </div>
            </fieldset>
          )}

          <div className="flex flex-wrap gap-2 mt-4">
            <button type="button" onClick={confirm} disabled={!canSave}
              className="rounded-full bg-accent text-white px-5 py-2.5 font-medium disabled:opacity-40">
              Confirm import
            </button>
            <button type="button" onClick={clear}
              className="rounded-full border border-stone-300 bg-white px-5 py-2.5 font-medium">
              Cancel
            </button>
          </div>
          {!canSave && result.errors.length === 0 && markerTotal === 0 && (
            <p className="text-sm text-stone-500 mt-2">No markers to import from this file.</p>
          )}
        </div>
      )}
    </section>
  );
}
