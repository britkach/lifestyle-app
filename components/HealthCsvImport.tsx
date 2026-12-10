"use client";
import { useMemo, useRef, useState } from "react";
import { fmtDate, kgToDisplay, newId, type HealthDay } from "@/lib/lifestyle";
import { parseHealthCsv, toHealthDays, type HealthCsvParseResult } from "@/lib/healthCsv";

const input = "rounded-xl border border-stone-300 bg-white px-3 py-2";

interface Props {
  existingDates: Set<string>;
  weightUnit: "lb" | "kg";
  onImport: (days: HealthDay[]) => void;
}

/**
 * CSV import for daily health metrics (steps, resting HR, sleep, weight,
 * active calories) — the landing spot for Apple Health / Garmin data.
 * Preview first; nothing saves until Confirm.
 */
export default function HealthCsvImport({ existingDates, weightUnit, onImport }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [rawText, setRawText] = useState<string | null>(null);
  const [fileError, setFileError] = useState("");
  const [source, setSource] = useState("Apple Health");
  const [savedMsg, setSavedMsg] = useState("");

  const result: HealthCsvParseResult | null = useMemo(() => {
    if (rawText == null) return null;
    try {
      return parseHealthCsv(rawText);
    } catch {
      return {
        days: [], warnings: [], detectedColumns: {}, dataRows: 0,
        errors: ["That file couldn't be read as CSV. Nothing was imported."],
      };
    }
  }, [rawText]);

  const overlap = result?.days.filter((d) => existingDates.has(d.date)).length ?? 0;
  const canSave = !!result && result.errors.length === 0 && result.days.length > 0;

  async function onFile(file: File | undefined) {
    setSavedMsg("");
    setFileError("");
    setRawText(null);
    setFileName(file?.name ?? "");
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setFileError("That file is over 5 MB — a daily-metrics CSV should be far smaller. Nothing was imported.");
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
    const days = toHealthDays(result.days, source.trim() || "CSV import", newId, new Date().toISOString());
    onImport(days);
    setSavedMsg(
      `Imported ${days.length} day${days.length === 1 ? "" : "s"}` +
        (overlap > 0 ? ` (${overlap} existing date${overlap === 1 ? "" : "s"} updated)` : "") +
        "."
    );
    clear();
  }

  const fmt = (v: number | null, digits = 0) =>
    v == null ? "—" : v.toLocaleString(undefined, { maximumFractionDigits: digits });

  return (
    <section className="rounded-2xl bg-white border border-stone-200 p-4">
      <h2 className="font-semibold text-lg mb-1">⌚ Apple Health / Garmin data</h2>
      <p className="text-sm text-stone-600 mb-3">
        How linking works: Garmin Connect syncs to Apple Health on your iPhone,
        Muse reads Apple Health, and the daily metrics land here via CSV import
        (steps, resting heart rate, sleep, weight, active calories). Note:
        Garmin-only metrics like Body Battery, HRV status, and GPS tracks
        don&apos;t come through Apple Health. You can also import any
        daily-metrics CSV yourself — one row per day.
      </p>

      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm">
          <span className="block font-medium mb-1">CSV file</span>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => onFile(e.target.files?.[0])}
            className={input}
          />
        </label>
        <label className="text-sm">
          <span className="block font-medium mb-1">Source label</span>
          <input
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className={input}
            placeholder="Apple Health"
          />
        </label>
        {fileName && (
          <button type="button" onClick={clear} className="text-sm text-stone-500 underline">
            Clear
          </button>
        )}
      </div>

      {fileError && <p className="text-sm text-red-700 mt-3">{fileError}</p>}
      {savedMsg && <p className="text-sm text-green-800 mt-3">{savedMsg}</p>}

      {result && (
        <div className="mt-4">
          {result.errors.length > 0 && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-800 mb-3">
              <p className="font-medium">Nothing will be imported:</p>
              <ul className="list-disc ml-5">
                {result.errors.slice(0, 8).map((e, i) => <li key={i}>{e}</li>)}
                {result.errors.length > 8 && <li>…and {result.errors.length - 8} more</li>}
              </ul>
            </div>
          )}
          {result.warnings.length > 0 && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900 mb-3">
              <ul className="list-disc ml-5">
                {result.warnings.slice(0, 5).map((w, i) => <li key={i}>{w}</li>)}
                {result.warnings.length > 5 && <li>…and {result.warnings.length - 5} more</li>}
              </ul>
            </div>
          )}

          {result.days.length > 0 && (
            <>
              <p className="text-sm text-stone-700 mb-2">
                Preview: {result.days.length} day{result.days.length === 1 ? "" : "s"} (
                {fmtDate(result.days[result.days.length - 1].date)} – {fmtDate(result.days[0].date)})
                {overlap > 0 &&
                  ` · ${overlap} date${overlap === 1 ? "" : "s"} already stored (non-empty imported values will update them)`}
                . Detected columns:{" "}
                {Object.entries(result.detectedColumns).map(([k, v]) => `${k} = “${v}”`).join(", ")}.
              </p>
              <div className="overflow-x-auto">
                <table className="text-sm w-full">
                  <thead>
                    <tr className="text-left text-stone-500">
                      <th className="py-1 pr-3 font-medium">Date</th>
                      <th className="py-1 pr-3 font-medium">Steps</th>
                      <th className="py-1 pr-3 font-medium">Resting HR</th>
                      <th className="py-1 pr-3 font-medium">Sleep (h)</th>
                      <th className="py-1 pr-3 font-medium">Weight ({weightUnit})</th>
                      <th className="py-1 font-medium">Active cal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.days.slice(0, 10).map((d) => (
                      <tr key={d.date} className="border-t border-stone-100">
                        <td className="py-1 pr-3">{fmtDate(d.date)}</td>
                        <td className="py-1 pr-3">{fmt(d.steps)}</td>
                        <td className="py-1 pr-3">{fmt(d.restingHeartRate)}</td>
                        <td className="py-1 pr-3">{fmt(d.sleepHours, 1)}</td>
                        <td className="py-1 pr-3">
                          {d.weightKg == null ? "—" : fmt(kgToDisplay(d.weightKg, weightUnit), 1)}
                        </td>
                        <td className="py-1">{fmt(d.activeCalories)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {result.days.length > 10 && (
                <p className="text-xs text-stone-500 mt-1">
                  Showing the 10 most recent of {result.days.length} days.
                </p>
              )}
              <button
                type="button"
                onClick={confirm}
                disabled={!canSave}
                className="mt-4 rounded-full bg-accent text-white px-4 py-2 font-medium disabled:opacity-40"
              >
                Confirm import
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
