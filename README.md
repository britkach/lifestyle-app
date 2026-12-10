# Lifestyle — personal app shell (local only)

Brian's personal lifestyle app: **Recipes**, **Workouts**, and **Blood Work**
in one place. The name is a placeholder — change it in one place,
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
(Home / Recipes / Workouts / Blood Work).

- **Home** (`/`): dashboard cards with real local counts — recipes seeded and
  shopping-list selections, workouts this week/total and latest, latest lab
  panel date with out-of-range marker count. Empty states when there's no data.
- **Recipes** (`/recipes`, detail `/recipes/[id]`, `/shopping`): 21 seeded
  recipes (3 Facebook, 18 Instagram) extracted 2026-12-10 from saved posts
  whose captions contained both ingredients and steps. Search/filter library,
  step-by-step cooking view, combined shopping list with servings multipliers,
  merged/grouped ingredients, and check-offs. Seed data: `data/recipes.json`
  (steps paraphrased, not copied captions).
- **Workouts** (`/workouts`, `/workouts/new`, `/workouts/[id]`): log a workout
  (date, title, strength/cardio/other, notes) with exercises as sets
  (reps + weight lb) or cardio (duration/distance); add/remove exercises and
  sets in the form. History list, view/edit/delete (confirm on delete),
  workouts-per-week chart (last 8 weeks), and per-exercise progress
  (best weight, recent sessions, top-weight trend bars). No seed data —
  empty state until Brian logs his first workout.
- **Blood Work** (`/blood-work`, `/blood-work/new`, `/blood-work/[id]`):
  lab panels (date, optional lab, notes) with markers (value, unit,
  reference low/high). Common-marker templates (cholesterol panel, glucose,
  A1C, testosterone, vitamin D, TSH, creatinine, ALT, AST) prefill editable
  default units/ranges — defaults only, match the lab report; not medical
  advice. Panel history, out-of-range flags vs the stored range, per-marker
  trend across panels (SVG line + list), edit/delete (confirm on delete).
  No seed lab values.

## Data & persistence (current state)

Everything is **localStorage in this browser only** — no auth, no Supabase,
no deploy yet:

| Key | Contents |
| --- | --- |
| `recipe-selections` / `recipe-checked` | shopping selections + check-offs |
| `lifestyle-workouts` | `Workout[]` (see `lib/lifestyle.ts`) |
| `lifestyle-blood-panels` | `LabPanel[]` (see `lib/lifestyle.ts`) |

Data model (TypeScript types in `lib/lifestyle.ts`, recipes in
`lib/types.ts`): `Workout { id, date, title, type, notes, exercises[] }`,
`Exercise { name, mode: sets|cardio, sets[{reps, weight}], durationMin,
distance, distanceUnit }`, `LabPanel { id, date, lab, notes, markers[] }`,
`Marker { name, value, unit, refLow, refHigh }`. Dates are local
`YYYY-MM-DD` strings.

## Deliberately not built yet

- **No auth / Supabase / deploy.** Local only; repo name and Supabase project
  not decided yet.
- **No in-app imports.** A web app can't read Facebook/Instagram saved items
  or Apple Health directly. Import path = Muse reads them through its
  connectors (saved posts for recipes; Apple Health for workout data),
  extracts structured records, and loads them in (reseed JSON now, upsert
  into Supabase later). 41 more recipe candidates from the 2026-12-10 scan
  lack full captions and would need video/blog extraction.
- No recipe editing UI or photos; no lab-report PDF upload/OCR yet
  (manual marker entry only).

## Where Supabase slots in later

- **Auth + owner-only RLS is required before blood work leaves the browser.**
  Same pattern as 1Wolf: Supabase Auth sign-in, every table carries
  `user_id`, RLS policies allow only `auth.uid() = user_id`. Blood-work
  tables especially must never be readable by anyone but Brian.
- Seams: `components/Store.tsx` (shopping selections/checks),
  `lib/lifestyle.ts` hooks `useWorkouts` / `usePanels` (swap localStorage
  load/save for per-user `workouts` / `lab_panels` table queries; component
  APIs stay the same), and `lib/recipes.ts` (swap JSON import for a
  `recipes` table query; ingredient/step shapes map to jsonb or child
  tables). Exercises/markers can be jsonb columns or child tables.
- One-time migration: read the localStorage keys above and insert them
  under Brian's user id on first sign-in, so nothing logged locally is lost.

## Next steps (need Brian)

1. **Pick the app name** (placeholder "Lifestyle" in `lib/app.ts`) and the
   **repo name** (e.g. `britkach/lifestyle-app` — not `recipe-app` anymore).
   Brian creates the private GitHub repo (Muse's GitHub app can't), then
   code can be pushed.
2. Pick/create a Supabase project (note free-project limits on existing
   accounts) for auth + owner-only storage, especially blood work.
3. Create the Vercel project from the repo and deploy.
