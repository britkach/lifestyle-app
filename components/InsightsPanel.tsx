"use client";
import { useMemo } from "react";
import { fmtDate, todayISO, type LabPanel } from "@/lib/lifestyle";
import { analyzePanels, INSIGHTS_DISCLAIMER, type InsightSeverity } from "@/lib/insights";

const SEVERITY_STYLE: Record<InsightSeverity, { badge: string; label: string }> = {
  urgent: { badge: "bg-red-700 text-white", label: "Prompt attention" },
  discuss: { badge: "bg-red-100 text-red-800", label: "Discuss" },
  watch: { badge: "bg-amber-100 text-amber-900", label: "Watch" },
  info: { badge: "bg-stone-100 text-stone-700", label: "Info" },
};

/**
 * Rules-based "review agent" v1 over stored panels (lib/insights.ts).
 * Runs locally; no data leaves the browser.
 */
export default function InsightsPanel({ panels }: { panels: LabPanel[] }) {
  const result = useMemo(() => analyzePanels(panels, todayISO()), [panels]);

  return (
    <section className="rounded-2xl bg-white border border-stone-200 p-4 mb-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
        <h2 className="font-semibold text-lg">🔎 Results review</h2>
        {result.latestDate && (
          <p className="text-sm text-stone-500">
            {result.panelCount} panel{result.panelCount === 1 ? "" : "s"} · latest{" "}
            {fmtDate(result.latestDate)} · {result.outOfRangeCount} out of range ·{" "}
            {result.inRangeCount} in range
          </p>
        )}
      </div>
      <p className="text-sm text-stone-600 mb-4">
        An automated check of your stored panels: out-of-range markers, trends,
        markers near a range edge, missing common markers, and panel recency —
        with general next steps for each.
      </p>

      <ul className="space-y-3">
        {result.findings.map((f) => (
          <li key={f.id} className="rounded-xl border border-stone-200 p-3">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${SEVERITY_STYLE[f.severity].badge}`}
              >
                {SEVERITY_STYLE[f.severity].label}
              </span>
              <span className="font-medium">{f.title}</span>
            </div>
            <p className="text-sm text-stone-700">{f.detail}</p>
            <p className="text-sm text-stone-700 mt-1">
              <span className="font-medium">Suggested next step:</span> {f.action}
            </p>
          </li>
        ))}
      </ul>

      <p className="text-xs text-stone-500 mt-4">{INSIGHTS_DISCLAIMER}</p>
    </section>
  );
}
