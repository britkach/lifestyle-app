import type { Recipe } from "./types";

// Pure cooking-plan logic: given the recipes Brian selected, work out a
// sensible order to cook them together — longest oven dish first, dishes
// that share an oven temperature staggered so they finish together, short
// high-temperature finishes last (after a temperature change), and
// prep/stovetop work slotted into the oven waits.
//
// Everything is heuristic parsing of the step text. When a step has no
// temperature or duration we fall back to a small estimate and flag the
// plan as estimated, rather than pretending precision we don't have.

export type StepKind = "preheat" | "oven" | "stovetop" | "prep" | "finish";

export interface ParsedStep {
  text: string;
  kind: StepKind;
  /** Oven temperature in °F, if the step mentions one. */
  tempF: number | null;
  /** Parsed duration in minutes (midpoint of a range), if mentioned. */
  minutes: number | null;
  /** Long hands-off time (freeze/chill/rise/rest) — make-ahead, not timeline. */
  passive: boolean;
}

export interface RecipePlan {
  recipe: Recipe;
  multiplier: number;
  steps: ParsedStep[];
  /** Temperature of the (first) oven-cooking step, °F. */
  ovenTempF: number | null;
  /** Total oven-cooking minutes (0 when the recipe never uses the oven). */
  ovenMinutes: number;
  /** Sheets/pans the oven step spreads over (1 unless the step says more). */
  ovenPans: number;
  /** True when any timing in this recipe had to be estimated. */
  estimated: boolean;
}

export interface TimelineEntry {
  /** Minutes from the start of cooking. */
  minute: number;
  kind: StepKind | "oven-in" | "oven-out" | "temp-change" | "serve" | "note";
  /** Recipe title, or "" for whole-plan entries (preheat, serve…). */
  recipeTitle: string;
  text: string;
  estimated?: boolean;
}

export interface OvenGroup {
  tempF: number;
  titles: string[];
  /** Longest oven time in the group — how long the oven is at this temp. */
  minutes: number;
}

export interface CookingPlan {
  recipes: RecipePlan[];
  ovenGroups: OvenGroup[];
  timeline: TimelineEntry[];
  /** Estimated total minutes, start of prep to serving. */
  totalMinutes: number;
  estimated: boolean;
  notes: string[];
}

const DEFAULT_STEP_MINUTES = 5;

/** Oven temperature mentioned in a step, normalised to °F (nearest 25). */
export function parseTempF(text: string): number | null {
  // Prefer an explicit °F reading; ignore internal-food temperatures
  // (e.g. "until 165°F") by requiring a plausible oven range.
  const f = [...text.matchAll(/(\d{3})\s*°?\s*F\b/g)]
    .map((m) => Number(m[1]))
    .filter((t) => t >= 250 && t <= 550);
  if (f.length) return Math.round(f[0] / 25) * 25;
  const c = [...text.matchAll(/(\d{2,3})\s*°?\s*C\b/g)]
    .map((m) => Number(m[1]))
    .filter((t) => t >= 120 && t <= 290);
  if (c.length) return Math.round(((c[0] * 9) / 5 + 32) / 25) * 25;
  return null;
}

/** Duration mentioned in a step, in minutes (midpoint of a range). */
export function parseMinutes(text: string): number | null {
  const found: number[] = [];
  const re =
    /(\d+(?:\.\d+)?)(?:\s*[-–]\s*(\d+(?:\.\d+)?))?\s*(hours?|hrs?|minutes?|mins?)\b/gi;
  for (const m of text.matchAll(re)) {
    // "every 5 minutes" / "after the first 15 minutes" are stir/check
    // intervals inside a longer cook, not the cook itself.
    const before = text.slice(Math.max(0, (m.index ?? 0) - 24), m.index ?? 0).toLowerCase();
    if (/\bevery\s*$/.test(before) || /after the first\s*$/.test(before)) continue;
    const lo = Number(m[1]);
    const hi = m[2] ? Number(m[2]) : lo;
    const mid = (lo + hi) / 2;
    found.push(/^h/i.test(m[3]) ? mid * 60 : mid);
  }
  if (!found.length) return null;
  // "Bake about 40 minutes total, stirring after 15…" — the total wins.
  // Otherwise sequential sub-steps ("cook 5 minutes, add X, cook 5 more")
  // add up.
  return /\btotal\b/i.test(text) ? Math.max(...found) : found.reduce((a, b) => a + b, 0);
}

const PAN_WORDS: Record<string, number> = { two: 2, three: 3, four: 4 };

/** Sheets/pans an oven step spreads over: "2 large baking sheets" -> 2. */
export function parsePanCount(text: string): number {
  const m = text
    .toLowerCase()
    .match(
      /\b(\d+|two|three|four)\s+(?:large\s+|small\s+|rimmed\s+)?(?:baking\s+)?(?:sheets?|sheet\s+pans?|pans?|trays?|dishes)\b/
    );
  if (!m) return 1;
  return PAN_WORDS[m[1]] ?? Math.max(1, Number(m[1]));
}

export function classifyStep(text: string, isLast: boolean): StepKind {
  const s = text.toLowerCase();
  if (/(pre)?heat (the )?oven|oven to \d/.test(s) && !/(roast|bake) (for|at|until|\d)/.test(s))
    return "preheat";
  const ovenCook =
    /\b(roast|bake|broil|air[- ]?fry)\b/.test(s) ||
    (/\boven\b/.test(s) && parseTempF(text) != null);
  const stovetop =
    /\b(boil|simmer|sear|fry|sauté|saute|steam|poach|blanch)\b/.test(s) ||
    /\b(pan|skillet|pot|saucepan|wok)\b/.test(s);
  // "While they roast, simmer…" / "Meanwhile blend…" is work done during
  // the oven wait, not oven work itself.
  if (/^(meanwhile|while)\b/.test(s.trim())) return stovetop ? "stovetop" : "prep";
  if (ovenCook) return "oven";
  if (
    isLast &&
    /\b(serve|platter|scatter|garnish|finish|top with|pile|spoon .* over|drizzle)\b/.test(s)
  )
    return "finish";
  if (stovetop) return "stovetop";
  return "prep";
}

export function analyzeRecipe(recipe: Recipe, multiplier = 1): RecipePlan {
  const steps: ParsedStep[] = recipe.steps.map((text, i) => ({
    text,
    kind: classifyStep(text, i === recipe.steps.length - 1),
    tempF: parseTempF(text),
    minutes: parseMinutes(text),
    passive:
      /\b(freeze|freezer|chill|refrigerat|rise|rising|rest|marinat|overnight|soak)\b/i.test(text) &&
      (parseMinutes(text) ?? 0) >= 60,
  }));
  // A roast/bake step often omits the temperature because the preheat step
  // already set it — inherit the most recent temperature mentioned.
  let lastTemp: number | null = null;
  for (const st of steps) {
    if (st.tempF != null) lastTemp = st.tempF;
    else if (st.kind === "oven") st.tempF = lastTemp;
  }
  const ovenSteps = steps.filter((s) => s.kind === "oven");
  const ovenMinutes = ovenSteps.reduce(
    (sum, s) => sum + (s.passive ? DEFAULT_STEP_MINUTES : s.minutes ?? DEFAULT_STEP_MINUTES * 3),
    0
  );
  return {
    recipe,
    multiplier,
    steps,
    ovenTempF: ovenSteps.find((s) => s.tempF != null)?.tempF ?? null,
    ovenMinutes,
    ovenPans: ovenSteps.length
      ? Math.max(...ovenSteps.map((s) => parsePanCount(s.text)))
      : 0,
    estimated: steps.some((s) => s.minutes == null && s.kind !== "preheat"),
  };
}

const est = (s: ParsedStep) => (s.passive ? DEFAULT_STEP_MINUTES : s.minutes ?? DEFAULT_STEP_MINUTES);
const round = (n: number) => Math.max(0, Math.round(n));

interface Phase {
  tempF: number;
  dishes: RecipePlan[]; // longest oven time first
  minutes: number; // longest dish — dishes are staggered to finish together
  start: number; // minute the phase's oven time begins (longest dish goes in)
}

export function buildCookingPlan(
  selected: { recipe: Recipe; multiplier: number }[]
): CookingPlan {
  const plans = selected.map(({ recipe, multiplier }) =>
    analyzeRecipe(recipe, multiplier)
  );
  const notes: string[] = [];
  const timeline: TimelineEntry[] = [];
  const push = (e: TimelineEntry) =>
    timeline.push({ ...e, minute: round(e.minute) });

  const ovenDishes = plans
    .filter((p) => p.ovenMinutes > 0)
    .sort((a, b) => b.ovenMinutes - a.ovenMinutes);
  const noOven = plans.filter((p) => p.ovenMinutes === 0);

  // Group oven dishes by temperature. The longest dish's temperature goes
  // first; other groups follow longest-first, which naturally puts a short
  // high-temperature finish (e.g. a 425°F glaze) last, after a temp change.
  const byTemp = new Map<number, RecipePlan[]>();
  for (const d of ovenDishes) {
    const t = d.ovenTempF ?? 400;
    if (d.ovenTempF == null)
      notes.push(`No oven temperature found for “${d.recipe.title}” — assumed 400°F.`);
    byTemp.set(t, [...(byTemp.get(t) ?? []), d]);
  }
  const phases: Phase[] = [...byTemp.entries()]
    .map(([tempF, dishes]) => ({
      tempF,
      dishes,
      minutes: Math.max(...dishes.map((d) => d.ovenMinutes)),
      start: 0,
    }))
    .sort((a, b) => b.minutes - a.minutes);

  const ovenGroups: OvenGroup[] = phases.map((p) => ({
    tempF: p.tempF,
    titles: p.dishes.map((d) => d.recipe.title),
    minutes: round(p.minutes),
  }));
  if (phases.length > 1)
    notes.push(
      `Oven runs at ${phases.map((p) => `${p.tempF}°F`).join(", then ")} — dishes are sequenced so the temperature only changes between groups.`
    );
  // Rack capacity is pans, not dishes: one dish spread over 2 sheets plus
  // a second dish is 3 pans in a normal 2-rack oven, and crowding steams
  // instead of crisping. The timeline consolidates the multi-sheet dish
  // partway through to free a rack before the next dish goes in.
  for (const p of phases) {
    const pans = p.dishes.reduce((sum, d) => sum + d.ovenPans, 0);
    if (pans > 2)
      notes.push(
        `${pans} pans would share the oven at ${p.tempF}°F, but a normal oven has 2 racks — the timeline consolidates the multi-sheet dish onto one sheet partway through to free a rack, rather than crowding all ${pans} in at once.`
      );
  }
  for (const p of plans)
    for (const s of p.steps)
      if (s.passive)
        notes.push(
          `“${p.recipe.title}” has a long hands-off step (${Math.round((s.minutes ?? 0) / 60)}h — freezing/chilling/rising). Start that well ahead; it isn't counted in the timeline.`
        );
  for (const p of plans)
    if (p.multiplier !== 1)
      notes.push(
        `“${p.recipe.title}” is ×${p.multiplier} — times assume one batch; a bigger batch may need a second pan or a few extra minutes.`
      );

  const stepsOf = (p: RecipePlan, kinds: StepKind[]) =>
    p.steps.filter((s) => kinds.includes(s.kind));
  // Steps before a dish's first oven step are its prep; non-oven steps after
  // that (glazes, hummus, sauces) are "during" work for the oven wait.
  const splitSteps = (p: RecipePlan) => {
    const firstOven = p.steps.findIndex((s) => s.kind === "oven");
    const before = firstOven === -1 ? p.steps : p.steps.slice(0, firstOven);
    const after = firstOven === -1 ? [] : p.steps.slice(firstOven + 1);
    // "Heat the oven to 400F. Shred the sprouts…" bundles real prep into
    // the preheat step — keep the part after the oven sentence.
    const prep = before.flatMap((s) => {
      if (s.kind !== "preheat") return [s];
      const rest = s.text
        .split(/(?<=\.)\s+/)
        .filter((sent) => !/(pre)?heat (the )?oven|oven to \d/i.test(sent))
        .join(" ")
        .trim();
      return rest ? [{ ...s, kind: "prep" as StepKind, text: rest }] : [];
    });
    const isFinish = (s: ParsedStep) =>
      s.kind === "finish" || /\b(hot(?!\s+water)|cooked|roasted|baked)\b/i.test(s.text);
    return {
      prep,
      oven: p.steps.filter((s) => s.kind === "oven"),
      during: after.filter((s) => (s.kind === "prep" || s.kind === "stovetop") && !isFinish(s)),
      finish: after.filter(isFinish),
    };
  };

  let cursor = 0;
  if (phases.length) {
    push({
      minute: 0,
      kind: "preheat",
      recipeTitle: "",
      text: `Heat the oven to ${phases[0].tempF}°F.`,
    });
    // Only the longest dish is prepped up front; everything else is prepped
    // during oven waits so it goes in fresh and finishes together.
    const first = phases[0].dishes[0];
    const firstPrep = splitSteps(first).prep;
    cursor = Math.min(
      20,
      Math.max(5, firstPrep.reduce((sum, s) => sum + est(s), 0))
    );
    let t = 0;
    for (const s of firstPrep) {
      push({ minute: t, kind: s.kind, recipeTitle: first.recipe.title, text: s.text, estimated: s.minutes == null });
      t += est(s);
    }
  }

  phases.forEach((phase, phaseIdx) => {
    phase.start = cursor;
    let phaseEnd = phase.start + phase.minutes;
    // If the phase needs more pans than racks, the multi-sheet dish gets
    // consolidated onto one sheet halfway through its cook (it has shrunk
    // by then), and any other dish waits for that freed rack instead of
    // crowding in. That can push the phase end out a few minutes.
    const totalPans = phase.dishes.reduce((sum, d) => sum + d.ovenPans, 0);
    const multiPan = phase.dishes.find((d) => d.ovenPans > 1);
    const consolidateAt =
      totalPans > 2 && multiPan
        ? phaseEnd - multiPan.ovenMinutes + Math.ceil(multiPan.ovenMinutes / 2)
        : null;
    const basePhaseEnd = phaseEnd;
    if (phaseIdx > 0) {
      push({
        minute: phase.start,
        kind: "temp-change",
        recipeTitle: "",
        text: `Change the oven to ${phase.tempF}°F.`,
      });
    }
    for (const dish of phase.dishes) {
      const parts = splitSteps(dish);
      let ovenIn = basePhaseEnd - dish.ovenMinutes;
      if (consolidateAt != null && dish !== multiPan && ovenIn < consolidateAt)
        ovenIn = consolidateAt;
      const dishEnd = ovenIn + dish.ovenMinutes;
      if (dishEnd > phaseEnd) phaseEnd = dishEnd;
      const isFirstDish = phaseIdx === 0 && dish === phase.dishes[0];
      if (!isFirstDish) {
        // Prep timed to finish just as the dish goes in — i.e. during the
        // previous dish's oven wait (or the previous phase).
        const prepMins = parts.prep.reduce((sum, s) => sum + est(s), 0);
        let t = Math.max(0, ovenIn - prepMins);
        for (const s of parts.prep) {
          push({ minute: t, kind: s.kind, recipeTitle: dish.recipe.title, text: s.text, estimated: s.minutes == null });
          t += est(s);
        }
      }
      for (const s of parts.oven) {
        push({
          minute: ovenIn,
          kind: "oven-in",
          recipeTitle: dish.recipe.title,
          text: s.text,
          estimated: s.minutes == null,
        });
      }
      if (consolidateAt != null && dish === multiPan) {
        push({
          minute: consolidateAt,
          kind: "note",
          recipeTitle: dish.recipe.title,
          text: `Consolidate the ${dish.recipe.title} from ${dish.ovenPans} sheets onto 1 — it has shrunk by now, and that frees a rack for the next dish instead of crowding ${totalPans} pans into a 2-rack oven.`,
        });
      }
      // Glazes/sauces/blending while this dish is in the oven.
      let t = ovenIn + 5;
      for (const s of parts.during) {
        push({ minute: Math.min(t, dishEnd), kind: s.kind, recipeTitle: dish.recipe.title, text: s.text, estimated: s.minutes == null });
        t += est(s);
      }
      push({
        minute: dishEnd,
        kind: "oven-out",
        recipeTitle: dish.recipe.title,
        text: `Take the ${dish.recipe.title} out of the oven.`,
      });
      for (const s of parts.finish) {
        push({ minute: dishEnd, kind: "finish", recipeTitle: dish.recipe.title, text: s.text, estimated: s.minutes == null });
      }
    }
    cursor = phaseEnd + (phaseIdx < phases.length - 1 ? 5 : 0); // temp-change allowance
  });

  // Recipes that never use the oven run during the oven wait when there is
  // one; otherwise they simply run in selection order.
  let t = phases.length ? phases[0].start : 0;
  for (const dish of noOven) {
    for (const s of dish.steps) {
      if (s.kind === "preheat") continue;
      push({ minute: t, kind: s.kind, recipeTitle: dish.recipe.title, text: s.text, estimated: s.minutes == null });
      t += est(s);
    }
  }

  const totalMinutes = round(Math.max(cursor, t, ...timeline.map((e) => e.minute)));
  push({
    minute: totalMinutes,
    kind: "serve",
    recipeTitle: "",
    text: "Serve — everything should land warm at about the same time.",
    estimated: plans.some((p) => p.estimated),
  });

  // Stable sort by minute; keep insertion order within the same minute.
  const ordered = timeline
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.minute - b.e.minute || a.i - b.i)
    .map(({ e }) => e);

  return {
    recipes: plans,
    ovenGroups,
    timeline: ordered,
    totalMinutes,
    estimated: plans.some((p) => p.estimated),
    notes,
  };
}
