"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { fmtDate, isOutOfRange, usePanels } from "@/lib/lifestyle";
import BloodCsvImport from "@/components/BloodCsvImport";
import InsightsPanel from "@/components/InsightsPanel";

export default function BloodWork() {
  const { panels, ready, save } = usePanels();
  const markerNames = useMemo(() => {
    const seen = new Map<string, string>();
    for (const p of panels) for (const m of p.markers) {
      const key = m.name.trim().toLowerCase();
      if (!seen.has(key)) seen.set(key, m.name.trim());
    }
    return [...seen.values()].sort((a, b) => a.localeCompare(b));
  }, [panels]);
  const [trendMarker, setTrendMarker] = useState("");

  const trend = useMemo(() => {
    const name = trendMarker || markerNames[0] || "";
    if (!name) return { name, points: [] as { date: string; value: number; unit: string; out: boolean }[] };
    const points = [...panels]
      .sort((a, b) => a.date.localeCompare(b.date))
      .flatMap((p) => p.markers
        .filter((m) => m.name.trim().toLowerCase() === name.toLowerCase() && m.value != null)
        .map((m) => ({ date: p.date, value: m.value as number, unit: m.unit, out: isOutOfRange(m) })));
    return { name, points };
  }, [panels, markerNames, trendMarker]);

  // Simple SVG trend line.
  const W = 560, H = 160, PAD = 28;
  const values = trend.points.map((p) => p.value);
  const min = values.length ? Math.min(...values) : 0;
  const max = values.length ? Math.max(...values) : 1;
  const span = max - min || 1;
  const coords = trend.points.map((p, i) => ({
    ...p,
    x: trend.points.length === 1 ? W / 2 : PAD + (i * (W - PAD * 2)) / (trend.points.length - 1),
    y: H - PAD - ((p.value - min) / span) * (H - PAD * 2),
  }));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="text-2xl font-bold">Blood Work</h1>
          {ready && panels.length > 0 && (
            <p className="text-stone-600">{panels.length} panel{panels.length === 1 ? "" : "s"} · latest {fmtDate(panels[0].date)}</p>
          )}
        </div>
        <Link href="/blood-work/new" className="rounded-full bg-accent text-white px-4 py-2 font-medium">+ Add panel</Link>
      </div>

      <p className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm mb-5">
        Personal tracking only — not medical advice. Data is currently stored only in
        this browser until Supabase owner-only storage is set up.
      </p>

      {ready && <InsightsPanel panels={panels} />}

      {ready && (
        <BloodCsvImport panels={panels} onSavePanels={(ps) => ps.forEach((p) => save(p))} />
      )}

      {!ready ? <p className="text-stone-500">Loading…</p> : panels.length === 0 ? (
        <div className="rounded-2xl bg-white border border-stone-200 p-6 text-center">
          <p className="font-medium mb-1">No lab panels yet</p>
          <p className="text-sm text-stone-600 mb-4">Add your first panel to track markers and trends over time.</p>
          <Link href="/blood-work/new" className="rounded-full bg-accent text-white px-4 py-2 font-medium">Add your first panel</Link>
        </div>
      ) : (
        <>
          {markerNames.length > 0 && (
            <section className="rounded-2xl bg-white border border-stone-200 p-4 mb-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <h2 className="font-semibold">Marker trend</h2>
                <select aria-label="Marker to trend" value={trend.name}
                  onChange={(e) => setTrendMarker(e.target.value)}
                  className="rounded-xl border border-stone-300 bg-white px-3 py-2">
                  {markerNames.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </div>
              {coords.length > 0 && (
                <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img"
                  aria-label={`${trend.name} trend across ${coords.length} panels`}>
                  {coords.length > 1 && (
                    <polyline fill="none" stroke="#C2410C" strokeWidth="2"
                      points={coords.map((c) => `${c.x},${c.y}`).join(" ")} />
                  )}
                  {coords.map((c, i) => (
                    <circle key={i} cx={c.x} cy={c.y} r="4" fill={c.out ? "#B91C1C" : "#C2410C"} />
                  ))}
                </svg>
              )}
              <ul className="text-sm text-stone-700 space-y-1 mt-2">
                {[...trend.points].reverse().map((p, i) => (
                  <li key={i} className={p.out ? "text-red-700 font-medium" : ""}>
                    {fmtDate(p.date)} — {p.value}{p.unit ? ` ${p.unit}` : ""}{p.out ? " (out of range)" : ""}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <h2 className="font-semibold text-lg mb-2">Panel history</h2>
          <ul className="space-y-3">
            {panels.map((p) => {
              const out = p.markers.filter(isOutOfRange);
              return (
                <li key={p.id}>
                  <Link href={`/blood-work/${p.id}`}
                    className="block rounded-2xl bg-white border border-stone-200 p-4 hover:border-accent">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{fmtDate(p.date)}</span>
                      {p.lab && <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs">{p.lab}</span>}
                      <span className="text-sm text-stone-500 ml-auto">{p.markers.length} markers</span>
                    </div>
                    <p className="text-sm mt-1">
                      {out.length > 0
                        ? <span className="text-red-700 font-medium">
                            Out of range: {out.map((m) => `${m.name} ${m.value}${m.unit ? ` ${m.unit}` : ""}`).join(" · ")}
                          </span>
                        : <span className="text-stone-600">All markers in range</span>}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
