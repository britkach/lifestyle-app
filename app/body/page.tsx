"use client";
import { useEffect, useMemo, useState } from "react";
import {
  CM_PER_IN, computeBmi, cmToDisplay, displayToCm, displayToKg, fmtDate,
  healthAverage, kgToDisplay, newId, todayISO, useBodyMeasurements,
  useBodyProfile, useHealthDays, type BodyMeasurement,
} from "@/lib/lifestyle";
import HealthCsvImport from "@/components/HealthCsvImport";

const input = "rounded-xl border border-stone-300 bg-white px-3 py-2 w-full";
const label = "block text-sm font-medium mb-1";
const card = "rounded-2xl bg-white border border-stone-200 p-4";

function parseNum(s: string): number | null {
  const t = s.trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

function fmt(n: number, digits = 1): string {
  return n.toLocaleString(undefined, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export default function Body() {
  const { profile, setProfile, ready: profileReady } = useBodyProfile();
  const { measurements, ready: measReady, save, remove } = useBodyMeasurements();
  const { days, ready: daysReady, mergeDays, clear: clearDays } = useHealthDays();

  const weightUnit = profile.weightUnit;
  const lengthUnit = weightUnit === "lb" ? "in" : "cm";

  // --- Profile form ---------------------------------------------------------
  const [heightFt, setHeightFt] = useState("");
  const [heightIn, setHeightIn] = useState("");
  const [heightCmInput, setHeightCmInput] = useState("");
  const [dob, setDob] = useState("");
  const [sex, setSex] = useState(profile.sex);
  const [profileMsg, setProfileMsg] = useState("");

  useEffect(() => {
    if (!profileReady) return;
    if (profile.heightCm != null) {
      const totalIn = profile.heightCm / CM_PER_IN;
      setHeightFt(String(Math.floor(totalIn / 12)));
      setHeightIn(String(Math.round((totalIn % 12) * 10) / 10));
      setHeightCmInput(String(Math.round(profile.heightCm * 10) / 10));
    }
    setDob(profile.dateOfBirth);
    setSex(profile.sex);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileReady]);

  function saveProfile() {
    let heightCm: number | null = null;
    if (profile.heightUnit === "imperial") {
      const ft = parseNum(heightFt);
      const inch = parseNum(heightIn);
      if (ft != null || inch != null) heightCm = ((ft ?? 0) * 12 + (inch ?? 0)) * CM_PER_IN;
    } else {
      heightCm = parseNum(heightCmInput);
    }
    setProfile({ ...profile, heightCm, dateOfBirth: dob, sex });
    setProfileMsg("Profile saved.");
  }

  const age = useMemo(() => {
    if (!profile.dateOfBirth) return null;
    const birth = new Date(`${profile.dateOfBirth}T00:00:00`);
    const now = new Date();
    let a = now.getFullYear() - birth.getFullYear();
    const beforeBirthday =
      now.getMonth() < birth.getMonth() ||
      (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate());
    if (beforeBirthday) a--;
    return a >= 0 && a < 130 ? a : null;
  }, [profile.dateOfBirth]);

  // --- Measurement form -------------------------------------------------------
  const [editingId, setEditingId] = useState<string | null>(null);
  const [mDate, setMDate] = useState(todayISO());
  const [mWeight, setMWeight] = useState("");
  const [mBodyFat, setMBodyFat] = useState("");
  const [mWaist, setMWaist] = useState("");
  const [mChest, setMChest] = useState("");
  const [mArm, setMArm] = useState("");
  const [mThigh, setMThigh] = useState("");
  const [mNotes, setMNotes] = useState("");
  const [formError, setFormError] = useState("");

  function resetForm() {
    setEditingId(null);
    setMDate(todayISO());
    setMWeight(""); setMBodyFat(""); setMWaist(""); setMChest("");
    setMArm(""); setMThigh(""); setMNotes(""); setFormError("");
  }

  function startEdit(m: BodyMeasurement) {
    const show = (cm: number | null) =>
      cm == null ? "" : String(Math.round(cmToDisplay(cm, weightUnit) * 10) / 10);
    setEditingId(m.id);
    setMDate(m.date);
    setMWeight(m.weightKg == null ? "" : String(Math.round(kgToDisplay(m.weightKg, weightUnit) * 10) / 10));
    setMBodyFat(m.bodyFatPct == null ? "" : String(m.bodyFatPct));
    setMWaist(show(m.waistCm));
    setMChest(show(m.chestCm));
    setMArm(show(m.armCm));
    setMThigh(show(m.thighCm));
    setMNotes(m.notes);
    setFormError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function saveMeasurement() {
    const weight = parseNum(mWeight);
    const bodyFat = parseNum(mBodyFat);
    const waist = parseNum(mWaist);
    const chest = parseNum(mChest);
    const arm = parseNum(mArm);
    const thigh = parseNum(mThigh);
    if (!mDate) { setFormError("Pick a date."); return; }
    if ([weight, bodyFat, waist, chest, arm, thigh].every((v) => v == null)) {
      setFormError("Enter at least one measurement (weight, body fat, or a circumference).");
      return;
    }
    const now = new Date().toISOString();
    const existing = measurements.find((m) => m.id === editingId);
    save({
      id: editingId ?? newId(),
      date: mDate,
      weightKg: weight == null ? null : displayToKg(weight, weightUnit),
      bodyFatPct: bodyFat,
      waistCm: waist == null ? null : displayToCm(waist, weightUnit),
      chestCm: chest == null ? null : displayToCm(chest, weightUnit),
      armCm: arm == null ? null : displayToCm(arm, weightUnit),
      thighCm: thigh == null ? null : displayToCm(thigh, weightUnit),
      notes: mNotes.trim(),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    });
    resetForm();
  }

  function deleteMeasurement(m: BodyMeasurement) {
    if (!window.confirm(`Delete the measurement from ${fmtDate(m.date)}?`)) return;
    remove(m.id);
    if (editingId === m.id) resetForm();
  }

  // --- Derived: latest, BMI, change, trend -----------------------------------
  const weightPoints = useMemo(
    () =>
      measurements
        .filter((m) => m.weightKg != null)
        .map((m) => ({ date: m.date, weightKg: m.weightKg as number }))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [measurements]
  );
  const latestWeight = weightPoints[weightPoints.length - 1] ?? null;
  const bmi = computeBmi(profile.heightCm, latestWeight?.weightKg ?? null);

  function weightChange(daysBack: number): number | null {
    if (!latestWeight || weightPoints.length < 2) return null;
    const target = new Date(`${latestWeight.date}T00:00:00`);
    target.setDate(target.getDate() - daysBack);
    const pad = (n: number) => String(n).padStart(2, "0");
    const targetISO = `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())}`;
    const earlier = [...weightPoints].reverse().find((p) => p.date <= targetISO);
    if (!earlier) return null;
    return kgToDisplay(latestWeight.weightKg - earlier.weightKg, weightUnit);
  }
  const change30 = weightChange(30);
  const change90 = weightChange(90);

  const W = 560, H = 160, PAD = 28;
  const displayWeights = weightPoints.map((p) => kgToDisplay(p.weightKg, weightUnit));
  const wMin = displayWeights.length ? Math.min(...displayWeights) : 0;
  const wMax = displayWeights.length ? Math.max(...displayWeights) : 1;
  const wSpan = wMax - wMin || 1;
  const coords = weightPoints.map((p, i) => ({
    ...p,
    x: weightPoints.length === 1 ? W / 2 : PAD + (i * (W - PAD * 2)) / (weightPoints.length - 1),
    y: H - PAD - ((displayWeights[i] - wMin) / wSpan) * (H - PAD * 2),
  }));

  // --- Health-day averages ------------------------------------------------------
  const avgRows = [
    { label: "Steps", field: "steps" as const, digits: 0, suffix: "" },
    { label: "Resting heart rate", field: "restingHeartRate" as const, digits: 0, suffix: " bpm" },
    { label: "Sleep", field: "sleepHours" as const, digits: 1, suffix: " h" },
    { label: "Active calories", field: "activeCalories" as const, digits: 0, suffix: " kcal" },
  ];

  const ready = profileReady && measReady && daysReady;

  return (
    <div>
      <h1 className="text-2xl font-bold mb-1">Body</h1>
      <p className="text-stone-600 mb-5">
        Height, weight, measurements, and imported daily health data.
      </p>
      <p className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm mb-5">
        Personal tracking only — not medical advice. Data is currently stored
        only in this browser until Supabase owner-only storage is set up.
      </p>

      {!ready ? <p className="text-stone-500">Loading…</p> : (
        <div className="space-y-6">
          {/* Profile */}
          <section className={card}>
            <h2 className="font-semibold text-lg mb-3">Profile</h2>
            <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label="Height units">
              {(["imperial", "metric"] as const).map((u) => (
                <button key={u} type="button"
                  onClick={() => setProfile({ ...profile, heightUnit: u })}
                  className={`rounded-full px-3 py-1.5 text-sm font-medium ${
                    profile.heightUnit === u ? "bg-accent text-white" : "bg-orange-100 text-accent"
                  }`}>
                  {u === "imperial" ? "Height ft/in" : "Height cm"}
                </button>
              ))}
              {(["lb", "kg"] as const).map((u) => (
                <button key={u} type="button"
                  onClick={() => setProfile({ ...profile, weightUnit: u })}
                  className={`rounded-full px-3 py-1.5 text-sm font-medium ${
                    weightUnit === u ? "bg-accent text-white" : "bg-orange-100 text-accent"
                  }`}>
                  Weight {u}
                </button>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-4">
              {profile.heightUnit === "imperial" ? (
                <>
                  <label>
                    <span className={label}>Height (ft)</span>
                    <input inputMode="numeric" value={heightFt} onChange={(e) => setHeightFt(e.target.value)} className={input} placeholder="5" />
                  </label>
                  <label>
                    <span className={label}>Height (in)</span>
                    <input inputMode="decimal" value={heightIn} onChange={(e) => setHeightIn(e.target.value)} className={input} placeholder="10" />
                  </label>
                </>
              ) : (
                <label>
                  <span className={label}>Height (cm)</span>
                  <input inputMode="decimal" value={heightCmInput} onChange={(e) => setHeightCmInput(e.target.value)} className={input} placeholder="178" />
                </label>
              )}
              <label>
                <span className={label}>Date of birth (optional)</span>
                <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className={input} />
              </label>
              <label>
                <span className={label}>Sex (optional)</span>
                <select value={sex} onChange={(e) => setSex(e.target.value as typeof sex)} className={input}>
                  <option value="">Not set</option>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                  <option value="other">Other</option>
                  <option value="prefer-not-to-say">Prefer not to say</option>
                </select>
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-3 mt-4">
              <button type="button" onClick={saveProfile}
                className="rounded-full bg-accent text-white px-4 py-2 font-medium">
                Save profile
              </button>
              {profileMsg && <span className="text-sm text-green-800">{profileMsg}</span>}
              {age != null && <span className="text-sm text-stone-600">Age {age}</span>}
            </div>

            <div className="grid gap-3 sm:grid-cols-3 mt-5 text-sm">
              <div className="rounded-xl bg-stone-50 border border-stone-200 p-3">
                <p className="text-stone-500">Latest weight</p>
                <p className="font-semibold text-base">
                  {latestWeight
                    ? `${fmt(kgToDisplay(latestWeight.weightKg, weightUnit))} ${weightUnit}`
                    : "No weight logged yet"}
                </p>
                {latestWeight && <p className="text-stone-500">{fmtDate(latestWeight.date)}</p>}
              </div>
              <div className="rounded-xl bg-stone-50 border border-stone-200 p-3">
                <p className="text-stone-500">BMI</p>
                <p className="font-semibold text-base">{bmi != null ? fmt(bmi) : "Add height + weight"}</p>
                <p className="text-stone-500">Rough screen only — not a diagnosis; it doesn&apos;t account for muscle mass or body composition.</p>
              </div>
              <div className="rounded-xl bg-stone-50 border border-stone-200 p-3">
                <p className="text-stone-500">Weight change</p>
                <p className="font-semibold text-base">
                  {change30 == null && change90 == null
                    ? "Needs older entries"
                    : [
                        change30 != null ? `30d ${change30 > 0 ? "+" : ""}${fmt(change30)} ${weightUnit}` : null,
                        change90 != null ? `90d ${change90 > 0 ? "+" : ""}${fmt(change90)} ${weightUnit}` : null,
                      ].filter(Boolean).join(" · ")}
                </p>
                <p className="text-stone-500">Vs the last entry on or before that many days ago.</p>
              </div>
            </div>

            {coords.length > 0 && (
              <div className="mt-5">
                <h3 className="font-medium mb-2">Weight trend ({weightUnit})</h3>
                <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img"
                  aria-label={`Weight trend across ${coords.length} entries`}>
                  {coords.length > 1 && (
                    <polyline fill="none" stroke="#C2410C" strokeWidth="2"
                      points={coords.map((c) => `${c.x},${c.y}`).join(" ")} />
                  )}
                  {coords.map((c, i) => (
                    <circle key={i} cx={c.x} cy={c.y} r="4" fill="#C2410C" />
                  ))}
                </svg>
                <p className="text-xs text-stone-500">
                  {fmtDate(coords[0].date)} – {fmtDate(coords[coords.length - 1].date)} ·{" "}
                  {fmt(wMin)}–{fmt(wMax)} {weightUnit}
                </p>
              </div>
            )}
          </section>

          {/* Measurement form */}
          <section className={card}>
            <h2 className="font-semibold text-lg mb-3">
              {editingId ? "Edit measurement" : "Log a measurement"}
            </h2>
            <div className="grid gap-3 sm:grid-cols-4">
              <label>
                <span className={label}>Date</span>
                <input type="date" value={mDate} onChange={(e) => setMDate(e.target.value)} className={input} />
              </label>
              <label>
                <span className={label}>Weight ({weightUnit})</span>
                <input inputMode="decimal" value={mWeight} onChange={(e) => setMWeight(e.target.value)} className={input} />
              </label>
              <label>
                <span className={label}>Body fat %</span>
                <input inputMode="decimal" value={mBodyFat} onChange={(e) => setMBodyFat(e.target.value)} className={input} />
              </label>
              <label>
                <span className={label}>Waist ({lengthUnit})</span>
                <input inputMode="decimal" value={mWaist} onChange={(e) => setMWaist(e.target.value)} className={input} />
              </label>
              <label>
                <span className={label}>Chest ({lengthUnit})</span>
                <input inputMode="decimal" value={mChest} onChange={(e) => setMChest(e.target.value)} className={input} />
              </label>
              <label>
                <span className={label}>Arm ({lengthUnit})</span>
                <input inputMode="decimal" value={mArm} onChange={(e) => setMArm(e.target.value)} className={input} />
              </label>
              <label>
                <span className={label}>Thigh ({lengthUnit})</span>
                <input inputMode="decimal" value={mThigh} onChange={(e) => setMThigh(e.target.value)} className={input} />
              </label>
              <label>
                <span className={label}>Notes</span>
                <input value={mNotes} onChange={(e) => setMNotes(e.target.value)} className={input} />
              </label>
            </div>
            {formError && <p className="text-sm text-red-700 mt-3">{formError}</p>}
            <div className="flex gap-2 mt-4">
              <button type="button" onClick={saveMeasurement}
                className="rounded-full bg-accent text-white px-4 py-2 font-medium">
                {editingId ? "Save changes" : "Add measurement"}
              </button>
              {editingId && (
                <button type="button" onClick={resetForm}
                  className="rounded-full bg-orange-100 text-accent px-4 py-2 font-medium">
                  Cancel edit
                </button>
              )}
            </div>
          </section>

          {/* History */}
          <section className={card}>
            <h2 className="font-semibold text-lg mb-3">Measurement history</h2>
            {measurements.length === 0 ? (
              <p className="text-sm text-stone-600">
                No measurements yet. Log your first weight above to start the trend.
              </p>
            ) : (
              <ul className="space-y-3">
                {measurements.map((m) => {
                  const parts: string[] = [];
                  if (m.weightKg != null) parts.push(`${fmt(kgToDisplay(m.weightKg, weightUnit))} ${weightUnit}`);
                  if (m.bodyFatPct != null) parts.push(`${fmt(m.bodyFatPct)}% body fat`);
                  const circ = (name: string, cm: number | null) => {
                    if (cm != null) parts.push(`${name} ${fmt(cmToDisplay(cm, weightUnit))} ${lengthUnit}`);
                  };
                  circ("waist", m.waistCm);
                  circ("chest", m.chestCm);
                  circ("arm", m.armCm);
                  circ("thigh", m.thighCm);
                  return (
                    <li key={m.id} className="rounded-xl border border-stone-200 p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{fmtDate(m.date)}</span>
                        <span className="text-sm text-stone-700">{parts.join(" · ")}</span>
                        <span className="ml-auto flex gap-3 text-sm">
                          <button type="button" onClick={() => startEdit(m)} className="text-accent font-medium">Edit</button>
                          <button type="button" onClick={() => deleteMeasurement(m)} className="text-red-700 font-medium">Delete</button>
                        </span>
                      </div>
                      {m.notes && <p className="text-sm text-stone-600 mt-1">{m.notes}</p>}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Imported daily health data */}
          <HealthCsvImport
            existingDates={new Set(days.map((d) => d.date))}
            weightUnit={weightUnit}
            onImport={mergeDays}
          />

          <section className={card}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h2 className="font-semibold text-lg">Daily health data</h2>
              {days.length > 0 && (
                <button type="button"
                  onClick={() => {
                    if (window.confirm("Delete all imported daily health data?")) clearDays();
                  }}
                  className="text-sm text-red-700 font-medium">
                  Clear imported data
                </button>
              )}
            </div>
            {days.length === 0 ? (
              <p className="text-sm text-stone-600">
                No daily health data imported yet. Once Garmin/Apple Health data is
                imported above, 7- and 30-day averages and recent days show here.
              </p>
            ) : (
              <>
                <p className="text-sm text-stone-600 mb-3">
                  {days.length} day{days.length === 1 ? "" : "s"} stored · latest{" "}
                  {fmtDate(days[0].date)}
                  {days[0].source ? ` · ${days[0].source}` : ""}
                </p>
                <div className="overflow-x-auto mb-4">
                  <table className="text-sm w-full">
                    <thead>
                      <tr className="text-left text-stone-500">
                        <th className="py-1 pr-3 font-medium">Average</th>
                        <th className="py-1 pr-3 font-medium">Last 7 days</th>
                        <th className="py-1 font-medium">Last 30 days</th>
                      </tr>
                    </thead>
                    <tbody>
                      {avgRows.map((row) => {
                        const a7 = healthAverage(days, row.field, 7);
                        const a30 = healthAverage(days, row.field, 30);
                        const cell = (a: typeof a7) =>
                          a == null ? "—" : `${fmt(a.average, row.digits)}${row.suffix} (${a.count}d)`;
                        return (
                          <tr key={row.field} className="border-t border-stone-100">
                            <td className="py-1 pr-3 font-medium">{row.label}</td>
                            <td className="py-1 pr-3">{cell(a7)}</td>
                            <td className="py-1">{cell(a30)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <h3 className="font-medium mb-2">Recent days</h3>
                <ul className="text-sm text-stone-700 space-y-1">
                  {days.slice(0, 14).map((d) => {
                    const parts: string[] = [];
                    if (d.steps != null) parts.push(`${d.steps.toLocaleString()} steps`);
                    if (d.restingHeartRate != null) parts.push(`RHR ${fmt(d.restingHeartRate, 0)} bpm`);
                    if (d.sleepHours != null) parts.push(`sleep ${fmt(d.sleepHours)} h`);
                    if (d.weightKg != null) parts.push(`${fmt(kgToDisplay(d.weightKg, weightUnit))} ${weightUnit}`);
                    if (d.activeCalories != null) parts.push(`${fmt(d.activeCalories, 0)} active cal`);
                    return (
                      <li key={d.id}>
                        <span className="font-medium">{fmtDate(d.date)}</span> — {parts.join(" · ")}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
