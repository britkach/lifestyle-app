import type { Ingredient, Recipe } from "./types";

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
  /** Amounts of this recipe's ingredients mentioned in the step, scaled. */
  amounts: string[];
  /** How long the step takes, e.g. "10–15 min" or "~5 min (estimated)". */
  durationLabel: string;
  /** Minutes used for scheduling (parsed, or the estimate behind the label). */
  durationMinutes: number;
  /** Practical guidance for vague actions (toasting nuts, searing…). */
  tip: string | null;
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
  /** Ingredient amounts used in this step, e.g. "¾ cup olive oil". */
  amounts?: string[];
  /** How long this step takes, e.g. "40 min" or "~3 min (estimated)". */
  durationLabel?: string;
  /** Practical guidance for vague actions (toasting nuts, searing…). */
  tip?: string | null;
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

// ---------------------------------------------------------------- amounts

/** Fraction-friendly quantity formatting (mirrors lib/recipes fmtQty). */
export function fmtAmountQty(q: number): string {
  const frac: [number, string][] = [
    [0.125, "⅛"], [0.25, "¼"], [0.333, "⅓"], [0.5, "½"],
    [0.667, "⅔"], [0.75, "¾"],
  ];
  const whole = Math.floor(q);
  const rem = q - whole;
  for (const [v, s] of frac)
    if (Math.abs(rem - v) < 0.04) return (whole ? whole + " " : "") + s;
  return String(Math.round(q * 100) / 100);
}

/** "¾ cup olive oil", "2 can cannellini beans (drained and rinsed)". */
export function formatAmount(ing: Ingredient, multiplier = 1): string {
  const qty =
    ing.quantity != null
      ? `${fmtAmountQty(ing.quantity * multiplier)}${ing.unit ? " " + ing.unit : ""} `
      : "";
  const note = ing.note ? ` (${ing.note})` : "";
  return `${qty}${ing.item}${note}`;
}

// Words that describe an ingredient without identifying it — matching on
// these alone would fire on half the steps in a recipe.
const GENERIC_WORDS = new Set([
  "fresh", "large", "small", "medium", "dried",
  "whole", "boneless", "skinless",
  "coarse", "fine", "raw", "cooked", "baby", "free", "fat", "all",
  "purpose", "or", "and", "with", "in", "of", "the", "a",
]);
// Step wording that refers to an ingredient without naming it.
const SYNONYMS: Record<string, string[]> = {
  herb: ["parsley", "thyme", "cilantro", "basil", "dill", "chive", "mint"],
  herbs: ["parsley", "thyme", "cilantro", "basil", "dill", "chive", "mint"],
  salted: ["salt"],
  seasoning: ["seasoning"],
};

function stem(word: string): string {
  let w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (w.endsWith("ies") && w.length > 4) w = w.slice(0, -3) + "y";
  else if (w.endsWith("oes")) w = w.slice(0, -2);
  else if (w.endsWith("es") && w.length > 4) w = w.slice(0, -2);
  else if (w.endsWith("s") && w.length > 3) w = w.slice(0, -1);
  return w;
}

function wordsOf(text: string): string[] {
  return text.toLowerCase().split(/[^a-z']+/).filter(Boolean).map(stem);
}

/**
 * Amounts of a recipe's ingredients mentioned in one step's text.
 *
 * Matching is by distinctive words of the item name ("beans" finds
 * cannellini beans, "Dijon" finds Dijon mustard, "miso" finds dark miso
 * paste). When several ingredients share a head word (olive oil vs sesame
 * oil, butter vs cold unsalted butter), only the best-scoring ones are
 * kept, so "olive oil" doesn't also list the sesame oil. Plain/hot water
 * only matches when the step actually calls for it as an ingredient —
 * "salted water" for boiling doesn't list the 2 tbsp hot water.
 */
export function amountsForStep(
  recipe: Recipe,
  stepText: string,
  multiplier = 1
): string[] {
  const stepWords = new Set(wordsOf(stepText));
  for (const w of [...stepWords])
    for (const syn of SYNONYMS[w] ?? []) stepWords.add(stem(syn));
  const lower = stepText.toLowerCase();
  // "skip extra salt" mentions salt to exclude it, not to use it.
  const negated = new Set<string>();
  for (const m of lower.matchAll(/\b(?:skip|no|without|omit)\s+(?:extra\s+|added\s+)?([a-z]+)/g))
    negated.add(stem(m[1]));

  interface Scored { ing: Ingredient; score: number; ratio: number; head: string }
  const scored: Scored[] = [];
  for (const ing of recipe.ingredients) {
    const itemWords = wordsOf(ing.item).filter((w) => !GENERIC_WORDS.has(w));
    if (!itemWords.length) continue;
    const isWater = itemWords.every((w) => w === "water" || w === "hot");
    if (isWater) {
      // Only when named as an ingredient: "hot water", "and water",
      // "add the water" — not "salted/boiling water" you cook in.
      const named =
        /\bhot water\b/.test(lower) ||
        /\b(and|add|with|plus|,)\s+(the\s+)?water\b/.test(lower);
      if (!named) continue;
      scored.push({ ing, score: 1, ratio: 1, head: "water" });
      continue;
    }
    const matched = itemWords.filter((w) => stepWords.has(w));
    if (!matched.length) continue;
    if (negated.has(itemWords[itemWords.length - 1])) continue;
    // A lone generic-ish match ("oil", "cheese", "sauce") only counts when
    // it's the ingredient's head word and nothing more specific matched.
    scored.push({
      ing,
      score: matched.length,
      ratio: matched.length / itemWords.length,
      head: itemWords[itemWords.length - 1],
    });
  }
  // Within a head-word group keep the best score (then best ratio); ties
  // keep both ("olive oil and sesame oil" lists both).
  const kept = scored.filter(
    (s) =>
      !scored.some(
        (o) =>
          o !== s &&
          o.head === s.head &&
          (o.score > s.score || (o.score === s.score && o.ratio > s.ratio))
      )
  );
  const seen = new Set<string>();
  return kept
    .map((s) => formatAmount(s.ing, multiplier))
    .filter((label) => (seen.has(label) ? false : (seen.add(label), true)));
}

// ------------------------------------------------------------- times/tips

/** Duration as written in the step ("10–15 min"), or null if unstated. */
export function parseDurationLabel(text: string): string | null {
  const parts: string[] = [];
  const re =
    /(\d+(?:\.\d+)?)(?:\s*[-–]\s*(\d+(?:\.\d+)?))?\s*(hours?|hrs?|minutes?|mins?)\b/gi;
  for (const m of text.matchAll(re)) {
    const before = text.slice(Math.max(0, (m.index ?? 0) - 24), m.index ?? 0).toLowerCase();
    if (/\bevery\s*$/.test(before) || /after the first\s*$/.test(before)) continue;
    const unit = /^h/i.test(m[3]) ? "h" : "min";
    parts.push(m[2] ? `${m[1]}–${m[2]} ${unit}` : `${m[1]} ${unit}`);
  }
  if (!parts.length) return null;
  if (/\btotal\b/i.test(text)) return parts[parts.length - 1] + " total";
  return parts.join(" + ");
}

interface Guidance { minutes: number; label: string; tip: string }

/**
 * Specific times/tips for vague actions recipes rarely quantify.
 * First matching rule wins, so specific (toast almonds) beats generic.
 */
const GUIDANCE: { test: RegExp; minutes: number; label: string; tip: string }[] = [
  { test: /\btoast(?:ing)?\b.*almond|almond.*\btoast(?:ing)?\b/i, minutes: 3, label: "2–3 min",
    tip: "Toast flaked almonds in a dry pan over medium heat, shaking often; pull at pale gold — they darken as they cool. Tip onto a plate so they stop cooking." },
  { test: /\btoast(?:ing)?\b.*walnut|walnut.*\btoast(?:ing)?\b/i, minutes: 4, label: "3–5 min",
    tip: "Toast walnuts in a dry pan over medium heat until fragrant and a shade darker, then tip onto a plate so they stop cooking." },
  { test: /\btoast(?:ing)?\b.*pine nut|pine nut.*\btoast(?:ing)?\b/i, minutes: 3, label: "2–3 min",
    tip: "Toast pine nuts in a dry pan over medium heat, stirring constantly — they burn fastest. Tip onto a plate the moment they turn golden." },
  { test: /\btoast(?:ing)?\b.*\b(nuts?|seeds?)\b|\b(nuts?|seeds?)\b.*\btoast(?:ing)?\b/i, minutes: 4, label: "3–5 min",
    tip: "Toast nuts in a dry pan over medium heat until fragrant and a shade darker (flaked almonds and pine nuts only 2–3 min); tip onto a plate so they stop cooking." },
  { test: /\bsoak\b.*\bskewer|skewer.*\bsoak/i, minutes: 30, label: "30 min",
    tip: "Soak wooden skewers in water at least 30 minutes so they don't burn in the oven." },
  { test: /(pre)?heat (the )?oven/i, minutes: 12, label: "10–15 min",
    tip: "Most ovens need 10–15 minutes to truly reach temperature, even after the beep." },
  { test: /\bsear\b/i, minutes: 6, label: "~5–8 min (estimated)",
    tip: "Sear in a properly hot pan without crowding, about 2–3 minutes per side, until charred in spots." },
  { test: /\bshred|grate\b/i, minutes: 10, label: "~10 min (estimated)",
    tip: "A food-processor slicer/grater disc makes this much faster than a knife." },
  { test: /\bblend|blitz\b|food processor(?! slicer)/i, minutes: 4, label: "~3–5 min (estimated)",
    tip: "Blend 2–3 minutes, scraping down once or twice, until completely silky; add butter/liquid gradually." },
  { test: /\bsimmer\b/i, minutes: 8, label: "~5–10 min (estimated)",
    tip: "Simmer gently, stirring now and then; a glaze is ready when it coats the back of a spoon." },
  { test: /\bboil\b/i, minutes: 10, label: "~10 min (estimated)",
    tip: "Start checking a couple of minutes early — if these cook further later (sear/roast), pull them while still firm in the middle." },
  { test: /\b(chop|dice|mince|slice|peel|cube)\b/i, minutes: 8, label: "~5–10 min (estimated)",
    tip: "Knife work is the slow part — get it all done before anything hits the heat." },
  { test: /\bthread|skewer\b/i, minutes: 5, label: "~5 min (estimated)",
    tip: "Leave a little space between pieces on each skewer so the edges caramelise instead of steaming." },
  { test: /\b(toss|coat|mix|stir together|whisk)\b/i, minutes: 3, label: "~3 min (estimated)",
    tip: "Toss thoroughly — hands work best for even coating." },
  { test: /\b(roast|bake|broil)\b/i, minutes: 25, label: "~25 min (estimated)",
    tip: "Check a few minutes before the stated time; stir or rotate pans halfway for even browning." },
  { test: /\b(serve|platter|scatter|garnish|plate)\b/i, minutes: 3, label: "~3 min (estimated)",
    tip: "Plate while everything is hot; finishing touches go on at the table if needed." },
];

export function guidanceForStep(text: string): Guidance | null {
  for (const g of GUIDANCE)
    if (g.test.test(text)) return { minutes: g.minutes, label: g.label, tip: g.tip };
  return null;
}

/**
 * Duration label + scheduling minutes for a step: the recipe's own time
 * when stated, otherwise a kind/action estimate labelled as estimated.
 */
export function durationForStep(
  text: string,
  kind: StepKind
): { label: string; minutes: number; estimated: boolean; tip: string | null } {
  const stated = parseDurationLabel(text);
  const parsed = parseMinutes(text);
  const guidance = guidanceForStep(text);
  if (stated && parsed != null)
    return { label: stated, minutes: parsed, estimated: false, tip: guidance?.tip ?? null };
  if (guidance)
    return {
      label: guidance.label.includes("estimated") ? guidance.label : `${guidance.label} (estimated)`,
      minutes: guidance.minutes,
      estimated: true,
      tip: guidance.tip,
    };
  const fallback: Record<StepKind, number> = {
    preheat: 12, oven: 25, stovetop: 8, prep: 5, finish: 3,
  };
  const minutes = fallback[kind];
  return { label: `~${minutes} min (estimated)`, minutes, estimated: true, tip: null };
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
  const steps: ParsedStep[] = recipe.steps.map((text, i) => {
    const kind = classifyStep(text, i === recipe.steps.length - 1);
    const duration = durationForStep(text, kind);
    return {
      text,
      kind,
      tempF: parseTempF(text),
      minutes: parseMinutes(text),
      passive:
        /\b(freeze|freezer|chill|refrigerat|rise|rising|rest|marinat|overnight|soak)\b/i.test(text) &&
        (parseMinutes(text) ?? 0) >= 60,
      amounts: amountsForStep(recipe, text, multiplier),
      durationLabel: duration.label,
      durationMinutes: duration.minutes,
      tip: duration.tip,
    };
  });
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

const est = (s: ParsedStep) =>
  s.passive ? DEFAULT_STEP_MINUTES : s.durationMinutes;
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
  // Timeline entry from a recipe step, carrying its amounts, duration and
  // tip so every line of the plan says how much and how long.
  const pushStep = (
    minute: number,
    kind: TimelineEntry["kind"],
    p: RecipePlan,
    s: ParsedStep,
    text = s.text
  ) =>
    push({
      minute,
      kind,
      recipeTitle: p.recipe.title,
      text,
      estimated: s.minutes == null,
      amounts: s.amounts,
      durationLabel: s.durationLabel,
      tip: s.tip,
    });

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
      if (!rest) return [];
      const duration = durationForStep(rest, "prep");
      return [{
        ...s,
        kind: "prep" as StepKind,
        text: rest,
        minutes: parseMinutes(rest),
        amounts: amountsForStep(p.recipe, rest, p.multiplier),
        durationLabel: duration.label,
        durationMinutes: duration.minutes,
        tip: duration.tip,
      }];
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

  // Prep the recipes assume but never schedule: nuts listed as "toasted"
  // and wooden skewers that need soaking. Surface them up front with
  // amounts and times, instead of leaving Brian to guess mid-cook.
  for (const p of plans) {
    const nuts = p.recipe.ingredients.filter(
      (i) =>
        /\b(almond|walnut|pine nut|pecan|hazelnut|cashew|pistachio|nut|seed)s?\b/i.test(i.item) &&
        /toast/i.test(i.note ?? "")
    );
    const alreadyToasts = p.steps.some((s) => /\btoast(ing)?\b(?!ed)/i.test(s.text));
    if (nuts.length && !alreadyToasts) {
      const names = nuts.map((i) => i.item).join(", ");
      const guidance = guidanceForStep(`toast ${names}`);
      push({
        minute: 0,
        kind: "prep",
        recipeTitle: p.recipe.title,
        text: `Toast the nuts (${names}) in a dry pan over medium heat, each kind separately.`,
        amounts: nuts.map((i) => formatAmount(i, p.multiplier)),
        durationLabel: guidance ? `${guidance.label} each (estimated)` : "~3–5 min each (estimated)",
        tip:
          guidance?.tip ??
          "Toast in a dry pan over medium heat until fragrant and a shade darker; tip onto a plate so they stop cooking.",
      });
    }
    const skewers = p.recipe.ingredients.filter((i) => /wooden skewer/i.test(i.item));
    if (skewers.length && !p.steps.some((s) => /soak/i.test(s.text))) {
      push({
        minute: 0,
        kind: "prep",
        recipeTitle: p.recipe.title,
        text: "Soak the wooden skewers in water.",
        amounts: skewers.map((i) => formatAmount(i, p.multiplier)),
        durationLabel: "30 min",
        tip: "At least 30 minutes soaking stops wooden skewers burning in the oven — start them first, they sit unattended.",
      });
    }
  }

  let cursor = 0;
  if (phases.length) {
    push({
      minute: 0,
      kind: "preheat",
      recipeTitle: "",
      text: `Heat the oven to ${phases[0].tempF}°F.`,
      durationLabel: "10–15 min (estimated)",
      tip: "Most ovens need 10–15 minutes to truly reach temperature, even after the beep. Start this first, then prep while it heats.",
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
      pushStep(t, s.kind, first, s);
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
        durationLabel: "~5 min (estimated)",
        tip: "Give the oven about 5 minutes to settle at the new temperature.",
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
          pushStep(t, s.kind, dish, s);
          t += est(s);
        }
      }
      for (const s of parts.oven) {
        pushStep(ovenIn, "oven-in", dish, s);
      }
      if (consolidateAt != null && dish === multiPan) {
        push({
          minute: consolidateAt,
          kind: "note",
          recipeTitle: dish.recipe.title,
          text: `Consolidate the ${dish.recipe.title} from ${dish.ovenPans} sheets onto 1 — it has shrunk by now, and that frees a rack for the next dish instead of crowding ${totalPans} pans into a 2-rack oven.`,
          durationLabel: "~2 min (estimated)",
          tip: "If it still piles up in a mound, leave it on 2 sheets a few more minutes rather than steaming it.",
        });
      }
      // Glazes/sauces/blending while this dish is in the oven.
      let t = ovenIn + 5;
      for (const s of parts.during) {
        pushStep(Math.min(t, dishEnd), s.kind, dish, s);
        t += est(s);
      }
      push({
        minute: dishEnd,
        kind: "oven-out",
        recipeTitle: dish.recipe.title,
        text: `Take the ${dish.recipe.title} out of the oven.`,
        durationLabel: "~1 min",
        tip: "Check doneness a few minutes before this point — ovens vary, and carryover heat finishes the job.",
      });
      for (const s of parts.finish) {
        pushStep(dishEnd, "finish", dish, s);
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
      pushStep(t, s.kind, dish, s);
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
    durationLabel: "~3 min (estimated)",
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
