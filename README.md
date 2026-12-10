# Lifestyle — personal app

Brian's personal lifestyle app: **Recipes**, **Workouts**, **Body**, and
**Blood Work** in one place. The name is a placeholder — change it in one place,
`lib/app.ts` (`APP_NAME`), once Brian picks a real name.

## Run it

```sh
cd ~/workspace/recipe-app/app
npm install   # first time only
npm run dev   # http://localhost:3000
npm run build # production build check
```

## What's built

Navigation: top bar on desktop, bottom tab bar on mobile
(Home / Recipes / Workouts / Body / Blood Work).

- **Home** (`/`): dashboard cards with real local counts — recipes seeded and
  shopping-list selections, workouts this week/total and latest, latest weight
  and 7-day step average, latest lab panel date with out-of-range marker
  count. Empty states when there's no data.
- **Recipes** (`/recipes`, detail `/recipes/[id]`, `/shopping`): 21 seeded
  recipes (3 Facebook, 18 Instagram) extracted 2026-12-10 from saved posts
  whose captions contained both ingredients and steps. Search/filter library,
  step-by-step cooking view, combined shopping list with servings multipliers,
  merged/grouped ingredients, and check-offs. Seed data: `data/recipes.json`
  (steps paraphrased, not copied captions). All 21 recipes have a photo
  (shown on cards and detail). Photos are stored as base64 JPEG text in
  `data/recipe-photos.ts` and served by `app/api/recipe-photo/[id]/route.ts`
  (`/api/recipe-photo/<id>`), because the GitHub push route for this app is
  UTF-8 text only and binary JPGs cannot be pushed as files. The Facebook/
  Instagram connectors don't expose post thumbnails, so photos came from
  image search and were downloaded locally — provenance and rights note in
  `data/recipe-photo-provenance.md`.
- **Workouts** (`/workouts`, `/workouts/plan`, `/workouts/new`,
  `/workouts/[id]`): 3-day/week plan (Press / Pull / Hinge, ~45 min each,
  templates in `lib/workout-plan.ts`) with "Start workout" prefill of the
  log form; log a workout
  (date, title, strength/cardio/other, notes) with exercises as sets
  (reps + weight lb) or cardio (duration/distance); add/remove exercises and
  sets in the form. History list, view/edit/delete (confirm on delete),
  workouts-per-week chart (last 8 weeks), and per-exercise progress
  (best weight, recent sessions, top-weight trend bars). No seed data —
  empty state until Brian logs his first workout.
- **Body** (`/body`): profile (height with ft/in or cm toggle, optional date
  of birth and sex, lb/kg weight preference), measurement log (date, weight,
  body fat %, waist/chest/arm/thigh circumferences, notes) with add/edit/
  delete (confirm on delete), weight trend chart (SVG), 30/90-day weight
  change, and BMI from height + latest weight with a plain "rough screen,
  not a diagnosis" note. Canonical storage is metric (cm/kg); display units
  follow the profile. No seed data. Also hosts **daily health data**
  (Apple Health / Garmin landing spot): CSV import (`lib/healthCsv.ts`,
  `components/HealthCsvImport.tsx`) for one-row-per-day metrics — steps,
  resting heart rate, sleep hours/minutes, weight (lb/kg), active calories —
  flexible headers, preview, confirm before saving, same-date merge.
  7/30-day averages and a recent-days list. Linking chain: Garmin Connect →
  Apple Health → Muse reads Apple Health → CSV import here. Garmin-only
  metrics (Body Battery, HRV status, GPS tracks) don't come through Apple
  Health.
- **Blood Work** (`/blood-work`, `/blood-work/new`, `/blood-work/[id]`):
  lab panels (date, optional lab, notes) with markers (value, unit,
  reference low/high). Common-marker templates (cholesterol panel, glucose,
  A1C, testosterone, vitamin D, TSH, creatinine, ALT, AST) prefill editable
  default units/ranges — defaults only, match the lab report; not medical
  advice. Panel history, out-of-range flags vs the stored range, per-marker
  trend across panels (SVG line + list), edit/delete (confirm on delete).
  No seed lab values. **CSV import** (`lib/labCsv.ts`,
  `components/BloodCsvImport.tsx`): import Rythm Health exports (Rythm app:
  Dashboard → Health Records → Download All → CSV; no public API) or generic
  lab CSVs — flexible header detection, preview with out-of-range flags,
  duplicate skip/replace choice, confirm before saving. **Results review**
  ("review agent" v1, `lib/insights.ts`, `components/InsightsPanel.tsx`):
  rules-based analysis that runs locally over stored panels — out-of-range
  markers on the latest panel (far-outside values flagged for prompt
  clinician contact), markers within 10% of a range edge, ≥10% trends
  (first→latest and last two panels), common markers missing from the
  latest panel, and panel recency — each with a general suggested next step
  (retest timing, discuss with clinician, category-level lifestyle context).
  Clear disclaimer: not medical advice, no diagnosis, no supplement dosing,
  no medication advice. `analyzePanels()` is a pure panels→findings function
  so a true AI review can replace/augment the rules later; in-app AI needs
  an API key + a cost decision + Supabase first, while Muse can review
  exported Rythm/lab CSVs in chat today.

## Data & persistence (current state)

Live at https://lifestyle-app-steel.vercel.app (repo
`britkach/lifestyle-app`), but data is **localStorage in this browser
only** — no auth or Supabase yet:

| Key | Contents |
| --- | --- |
| `recipe-selections` / `recipe-checked` | shopping selections + check-offs |
| `lifestyle-workouts` | `Workout[]` (see `lib/lifestyle.ts`) |
| `lifestyle-blood-panels` | `LabPanel[]` (see `lib/lifestyle.ts`) |
| `lifestyle-body-profile` | `BodyProfile` (height, DOB, sex, unit prefs) |
| `lifestyle-body-measurements` | `BodyMeasurement[]` (metric storage) |
| `lifestyle-health-days` | `HealthDay[]` (imported daily metrics) |

Data model (TypeScript types in `lib/lifestyle.ts`, recipes in
`lib/types.ts`): `Workout { id, date, title, type, notes, exercises[] }`,
`Exercise { name, mode: sets|cardio, sets[{reps, weight}], durationMin,
distance, distanceUnit }`, `LabPanel { id, date, lab, notes, markers[] }`,
`Marker { name, value, unit, refLow, refHigh }`,
`BodyProfile { heightCm, dateOfBirth, sex, heightUnit, weightUnit }`,
`BodyMeasurement { id, date, weightKg, bodyFatPct, waistCm, chestCm, armCm,
thighCm, notes }`, `HealthDay { id, date, steps, restingHeartRate,
sleepHours, weightKg, activeCalories, source }`. Dates are local
`YYYY-MM-DD` strings.

## Deliberately not built yet

- **No auth / Supabase.** Deployed on Vercel; Supabase project not decided
  yet, so data does not sync between devices.
- **No direct in-app account links.** A web app can't read Facebook/
  Instagram saved items, Apple Health, or Garmin directly. Import path =
  Muse reads them through its connectors (saved posts for recipes; Apple
  Health — including Garmin data synced into it — for daily health metrics),
  extracts structured records, and loads them in via the CSV imports
  (upsert into Supabase later). No in-app AI review yet (see Blood Work). 41 more recipe candidates from the 2026-12-10 scan
  lack full captions and would need video/blog extraction.
- No recipe editing UI; no lab-report PDF upload/OCR yet (CSV import and
  manual marker entry only).

## Where Supabase slots in later

- **Auth + owner-only RLS is required before blood work leaves the browser.**
  Same pattern as 1Wolf: Supabase Auth sign-in, every table carries
  `user_id`, RLS policies allow only `auth.uid() = user_id`. Blood-work
  tables especially must never be readable by anyone but Brian.
- Seams: `components/Store.tsx` (shopping selections/checks),
  `lib/lifestyle.ts` hooks `useWorkouts` / `usePanels` / `useBodyProfile` /
  `useBodyMeasurements` / `useHealthDays` (swap localStorage load/save for
  per-user table queries; component APIs stay the same), and
  `lib/recipes.ts` (swap JSON import for a
  `recipes` table query; ingredient/step shapes map to jsonb or child
  tables). Exercises/markers can be jsonb columns or child tables.
- One-time migration: read the localStorage keys above and insert them
  under Brian's user id on first sign-in, so nothing logged locally is lost.

## Next steps (need Brian)

1. **Pick the app name** (placeholder "Lifestyle" in `lib/app.ts`).
2. Pick/create a Supabase project (note free-project limits on existing
   accounts) for auth + owner-only storage, especially blood work.
