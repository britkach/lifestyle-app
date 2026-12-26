import type { Ingredient, Recipe } from "./types";

// Pure cooking-plan logic: given the recipes Brian selected, work out a
// sensible order to cook them together — longest oven dish first, dishes
// that share an oven temperature staggered so they finish together, short
// high-temperature finishes last (after a temperature change), and
// prep/stovetop work slotted into the oven waits.
//
// Scheduling respects each recipe's own step order: prep that must happen
// before a dish goes in the oven finishes before oven-in (however long it
// takes — a 30-minute marinade or a 2-hour rise is not capped), sequential
// oven steps at different temperatures run in order, and only genuine
// "meanwhile/while" work (or an independent sauce/dressing component) is
// slotted into an oven wait. Long make-ahead steps (freezing a Creami
// pint, chilling overnight) are separated from the active timeline and
// labelled, instead of pretending the dish serves 18 minutes after a
// 16-hour freeze.
//
// Everything is heuristic parsing of the step text. When a step has no
// temperature or duration we fall back to a labelled estimate rather than
// pretending precision we don't have.

export type StepKind = "preheat" | "oven" | "stovetop" | "prep" | "finish";

export interface ParsedStep {
  text: string;
  kind: StepKind;
  /** Oven temperature in °F, if the step mentions one. */
  tempF: number | null;
  /** Parsed duration in minutes (midpoint of a range), if mentioned. */
  minutes: number | null;
  /** Hands-off time (rise/proof/marinate/rest) — counted in the timeline. */
  passive: boolean;
  /**
   * Make-ahead separation (freeze/chill for hours or overnight): the
   * timeline pauses here and resumes afterwards; the wait itself is not
   * counted in totalMinutes and the plan says so.
   */
  makeAhead: boolean;
  /** "Meanwhile…/While…" work meant to happen during another step. */
  meanwhile: boolean;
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
  /** Scheduling minutes behind the label (for ordering checks). */
  durationMinutes?: number;
  /** Recipe id + step index this entry came from, when it is a recipe step. */
  recipeId?: string;
  stepIndex?: number;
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
  /**
   * Estimated total minutes, start of prep to serving. Excludes any
   * make-ahead freeze/chill separation, which the notes call out.
   */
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

interface DurationHit {
  minutes: number;
  label: string;
  index: number;
  end: number;
}

/**
 * Duration mentions that are part of the step's own length. Intervals
 * inside a longer cook are excluded: "every 5 minutes", "after the first
 * 15", "flipping at 6 minutes", "rotating after 40 minutes", "broiling
 * the last 1–2 minutes", "give it 5 more minutes if needed".
 */
function durationHits(text: string): DurationHit[] {
  const hits: DurationHit[] = [];
  const re =
    /(\d+(?:\.\d+)?)(?:\s*[-–]\s*(\d+(?:\.\d+)?))?\s*(hours?|hrs?|minutes?|mins?|seconds?|secs?)\b/gi;
  for (const m of text.matchAll(re)) {
    const idx = m.index ?? 0;
    const before = text.slice(Math.max(0, idx - 32), idx).toLowerCase();
    if (/\bevery\s*$/.test(before)) continue;
    if (/after the first\s*$/.test(before)) continue;
    if (/\b(flipping|flip|rotating|rotate|stirring|stir|turning|turn|checking|check)\s+(at|after)\s*$/.test(before)) continue;
    if (/\bthe last\s*$/.test(before)) continue;
    if (/\bgive it\s*$/.test(before) && /\bmore\b/i.test(text.slice(idx, idx + 24))) continue;
    const lo = Number(m[1]);
    const hi = m[2] ? Number(m[2]) : lo;
    const mid = (lo + hi) / 2;
    const unit = m[3].toLowerCase();
    const minutes = unit.startsWith("h") ? mid * 60 : unit.startsWith("s") ? mid / 60 : mid;
    const labelUnit = unit.startsWith("h") ? "h" : unit.startsWith("s") ? "sec" : "min";
    hits.push({
      minutes,
      label: m[2] ? `${m[1]}–${m[2]} ${labelUnit}` : `${m[1]} ${labelUnit}`,
      index: idx,
      end: idx + m[0].length,
    });
  }
  return hits;
}

/** True when the durations in a step are alternatives joined by "or". */
function durationsAreAlternatives(text: string, hits: DurationHit[]): boolean {
  if (hits.length < 2) return false;
  const between = text.slice(hits[0].end, hits[hits.length - 1].index);
  return /\bor\b/i.test(between);
}

/** Duration mentioned in a step, in minutes (midpoint of a range). */
export function parseMinutes(text: string): number | null {
  const hits = durationHits(text);
  if (!hits.length) return null;
  // "Bake about 40 minutes total, stirring after 15…" — the total wins.
  if (/\btotal\b/i.test(text)) return Math.max(...hits.map((h) => h.minutes));
  // Alternatives ("15–18 min (small) or about 25 min (large)", "rest 15
  // or hot water 2") must not sum — schedule the longer option.
  if (durationsAreAlternatives(text, hits))
    return Math.max(...hits.map((h) => h.minutes));
  // Sequential sub-steps ("cook 5 minutes, add X, cook 5 more",
  // "bake 12 minutes, then broil 2–4") add up.
  return hits.reduce((a, h) => a + h.minutes, 0);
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
  "coarse", "fine", "raw", "cooked", "baby", "free", "fat", "all", "liquid",
  "purpose", "or", "and", "with", "in", "of", "the", "a",
]);
// Step wording that refers to an ingredient without naming it.
const SYNONYMS: Record<string, string[]> = {
  herb: ["parsley", "thyme", "cilantro", "basil", "dill", "chive", "mint", "oregano", "bay"],
  herbs: ["parsley", "thyme", "cilantro", "basil", "dill", "chive", "mint", "oregano", "bay"],
  citrus: ["orange", "lemon", "lime"],
  citru: ["orange", "lemon", "lime"], // stem("citrus")
  mayo: ["mayonnaise"],
  chees: ["cheese", "mozzarella"], // stem("cheeses")
  chipotl: ["chipotle"], // stem("chipotles")
  sweetener: ["honey", "maple", "syrup", "sugar"],
  chia: ["seed"],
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

/** Spice/seasoning ingredients: powders, paprika, salt, pepper, dried herbs. */
function isSeasoning(ing: Ingredient): boolean {
  if (/bell pepper|peppers in adobo/i.test(ing.item)) return false;
  return /\b(powder|paprika|salt|pepper|oregano|cumin|cayenne|seasoning|spices?|fennel|coriander|cloves?|cinnamon|chilli powder|chili powder)/i.test(
    ing.item
  );
}

function isTopping(ing: Ingredient): boolean {
  return /\b(to top|garnish|to serve|for topping|mix-in|to finish)\b/i.test(ing.note ?? "");
}

/**
 * Amounts for collective references a step makes without naming items:
 * "whisk all sauce ingredients", "mix the dry seasonings", "blend base
 * ingredients / everything", "coat with the mixed spices", "seasonings".
 * Returns null when the step makes no such reference.
 */
function collectiveAmounts(
  recipe: Recipe,
  stepText: string,
  multiplier: number
): string[] | null {
  const lower = stepText.toLowerCase();
  const stepIdx = recipe.steps.indexOf(stepText);
  const laterSteps = stepIdx >= 0 ? recipe.steps.slice(stepIdx + 1) : [];
  const mentionedLater = (ing: Ingredient) => {
    const head = wordsOf(ing.item).filter((w) => !GENERIC_WORDS.has(w)).pop();
    return head != null && laterSteps.some((s) => wordsOf(s).includes(head));
  };
  const labels = (ings: Ingredient[]) => ings.map((i) => formatAmount(i, multiplier));

  // "half the spice blend" / "remaining spice blend" — the blend was
  // listed in an earlier step; don't re-list full amounts as if new.
  if (/\b(half|remaining|rest of) (the )?(spice )?blend\b/.test(lower))
    return [lower.includes("half") ? "½ of the spice blend (mixed in step 1)" : "remaining spice blend (mixed in step 1)"];

  const groups: Ingredient[][] = [];
  if (/\bmix everything except\b/.test(lower))
    groups.push(
      recipe.ingredients.filter(
        (i) => !/butter/i.test(i.item) && !/egg wash|sprinkle/i.test(i.note ?? "")
      )
    );
  if (/\b(dry seasonings|seasonings|mixed spices|spice blend|spices|seasoning to taste)\b/.test(lower))
    groups.push(recipe.ingredients.filter(isSeasoning));
  if (/\b(cook|blend|build)\b[^.]*\bvegetables\b/.test(lower))
    groups.push(
      recipe.ingredients.filter(
        (i) =>
          /\b(onion|celery|carrot|potato|bell pepper|zucchini|mushroom|tomato|chilli|chile|bok choy|sprout)/i.test(i.item) &&
          !/powder/i.test(i.item)
      )
    );
  if (/\bsauce ingredients\b/.test(lower))
    // Sauce components are the ones no later step scatters/arranges on
    // top and that aren't toppings (dumplings: everything before the
    // bok choy, dumplings and toppings).
    groups.push(recipe.ingredients.filter((i) => !isTopping(i) && !mentionedLater(i)));
  if (/\b(base ingredients|blend base|blend everything|everything in the pint)\b/.test(lower))
    // Creami base = everything except mix-ins/garnish added after spinning.
    groups.push(
      recipe.ingredients.filter(
        (i) =>
          !isTopping(i) &&
          !laterSteps.some(
            (st) => /mix-in/i.test(st) && wordsOf(st).some((w) => wordsOf(i.item).includes(w))
          )
      )
    );
  const all = groups.flat();
  if (all.length) return labels(all);
  return null;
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
 * Collective references ("all sauce ingredients", "the seasonings",
 * "blend base") list the relevant group instead.
 */
export function amountsForStep(
  recipe: Recipe,
  stepText: string,
  multiplier = 1
): string[] {
  const collective = collectiveAmounts(recipe, stepText, multiplier);
  const stepWords = new Set(wordsOf(stepText));
  for (const w of [...stepWords])
    for (const syn of SYNONYMS[w] ?? []) stepWords.add(stem(syn));
  const lower = stepText.toLowerCase();
  // "skip extra salt" mentions salt to exclude it, not to use it.
  const negated = new Set<string>();
  for (const m of lower.matchAll(/\b(?:skip|no|without|omit|except)\s+(?:extra\s+|added\s+)?([a-z]+)/g))
    negated.add(stem(m[1]));

  interface Scored { ing: Ingredient; score: number; ratio: number; head: string }
  const scored: Scored[] = [];
  for (const ing of recipe.ingredients) {
    const itemWords = wordsOf(ing.item).filter((w) => !GENERIC_WORDS.has(w));
    if (!itemWords.length) continue;
    // "the sauce" already made is not a fresh amount of a sauce component.
    if (
      /\bsauce\b/.test(ing.item.toLowerCase()) &&
      /\b(the|over|over the) sauce\b/.test(lower) &&
      !wordsOf(ing.item).some((w) => w !== "sauce" && stepWords.has(w))
    )
      continue;
    if (/cottage cheese/i.test(ing.item) && !/\bcottage\b/.test(lower)) continue;
    if (/\begg mixture\b/.test(lower) && /\begg/.test(ing.item.toLowerCase())) continue;
    if (/\blime wheel\b/.test(lower) && /lime juice/i.test(ing.item) && !/\bjuice\b/.test(lower)) continue;
    if (/\bcoarse\b/.test(lower) && ing.item.toLowerCase() === "salt") continue;
    if (/\begg wash\b/.test(lower) && /\beggs?\b/i.test(ing.item) && !/egg wash/i.test(ing.note ?? "")) continue;
    // Skewer sticks are equipment, not an amount — only list them where
    // they are soaked/threaded, not in a finish step that mentions them.
    if (/skewer/.test(ing.item.toLowerCase()) && !/\b(soak|thread)\b/.test(lower)) continue;
    // "Serve with warmed remaining sauce" on a bake step is the serving
    // sauce from an earlier step, not an amount used in the bake.
    if (
      /\bsauce\b/.test(ing.item.toLowerCase()) &&
      /\b(bake|roast)\b/.test(lower) &&
      /\bserve with\b/.test(lower)
    )
      continue;
    // A powder (garlic powder) is not the fresh item: plain "garlic" in a
    // step means the cloves, unless the step says powder/seasonings.
    if (
      /\bpowder\b/.test(ing.item.toLowerCase()) &&
      !/\bpowders?\b/.test(lower) &&
      !/\bseasonings?\b/.test(lower)
    )
      continue;
    // Salt mentioned only as "salted water" is cooking water, not the
    // measured salt for coating/seasoning.
    if (
      itemWords.includes("salt") &&
      /\bsalted water\b/.test(lower) &&
      !/\bsalt\b/.test(lower.replace(/salted water/g, ""))
    )
      continue;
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
    const headWord = itemWords[itemWords.length - 1];
    // "chicken" alone is not chicken broth, "almond" is not almond
    // flour/butter, "sesame" (seeds) is not sesame oil, "steak" is not
    // steak seasoning — these heads must actually be named.
    if (
      ["broth", "stock", "flour", "butter", "oil", "seasoning"].includes(headWord) &&
      !matched.includes(headWord)
    )
      continue;
    // "pepper" in a seasoning step is not a bell pepper / pepper jack.
    if (/bell pepper/i.test(ing.item) && !/\bbell\b/.test(lower)) continue;
    if (/pepper jack/i.test(ing.item) && !/\b(jack|cheese|cheeses)\b/.test(lower)) continue;
    // Toppings/garnish matched only by a shared word ("lime" from lime
    // juice matching the lime-wheel garnish) list only where added.
    if (
      isTopping(ing) &&
      matched.length < itemWords.length &&
      !/\b(serve|garnish|top|finish|scatter|spread|pile|mix-in)\b/.test(lower) &&
      !(matched.includes(headWord) && matched.length / itemWords.length >= 0.5)
    )
      continue;
    if (negated.has(itemWords[itemWords.length - 1])) continue;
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
          (o.score > s.score ||
            (o.score === s.score && s.score === 1 && o.ratio > s.ratio))
      )
  );
  const seen = new Set<string>();
  return [...(collective ?? []), ...kept.map((s) => formatAmount(s.ing, multiplier))].filter(
    (label) => (seen.has(label) ? false : (seen.add(label), true))
  );
}

// ------------------------------------------------------------- times/tips

/** Duration as written in the step ("10–15 min"), or null if unstated. */
export function parseDurationLabel(text: string): string | null {
  const hits = durationHits(text);
  if (!hits.length) return null;
  if (/\btotal\b/i.test(text)) return hits[hits.length - 1].label + " total";
  if (durationsAreAlternatives(text, hits))
    return hits.map((h) => h.label).join(" or ") + " (timeline uses the longer option)";
  return hits.map((h) => h.label).join(" + ");
}

interface Guidance { minutes: number; label: string; tip: string }

/**
 * Specific times/tips for vague actions recipes rarely quantify.
 * First matching rule wins, so specific (toast almonds) beats generic.
 * Long unstated cooks (braise until shreddable, build a soup) get honest
 * labelled ranges that say what they depend on, never a precise guess.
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
  // Cocktails are minutes, not a quarter hour.
  { test: /\bshake\b.*\bchilled\b|\bshake\b.*\bice\b/i, minutes: 2, label: "~1 min (estimated)",
    tip: "Shake hard with plenty of ice for about 10–15 seconds, until the tin frosts; the rest is getting the glass ready." },
  { test: /\bstir\b.*\bchilled\b|mixing glass/i, minutes: 2, label: "~1–2 min (estimated)",
    tip: "Stir with ice about 30 seconds, until the mixing glass feels cold and the drink is properly diluted — longer just waters it down." },
  { test: /\bstrain\b/i, minutes: 1, label: "~1 min (estimated)",
    tip: "Strain straight away so the drink doesn't keep diluting." },
  { test: /\b(float|express|garnish)\b.*\b(wine|oil|peel|cherry|wheel|anise)\b/i, minutes: 2, label: "~2 min (estimated)",
    tip: "Float the wine slowly over the back of a spoon so it layers instead of mixing in." },
  // Long unstated cooks: honest ranges, labelled with what they depend on.
  { test: /\bbraise\b.*\b(shred|tender|fall)/i, minutes: 180, label: "~2.5–3.5 h (estimated — until shreddable)",
    tip: "No time is stated: chuck chunks braise roughly 2.5–3.5 hours depending on chunk size and how gentle the simmer is. Start checking at 2.5 hours; it's done when it shreds with no resistance." },
  { test: /\bbuild the soup\b|\bcook chicken and vegetables\b/i, minutes: 35, label: "~30–40 min (estimated)",
    tip: "The caption doesn't time this: roughly 8–10 min to cook the chicken, 5 min for the vegetables, 15–20 min simmering the potato in broth until tender, then a few minutes to thicken and finish with cream. Depends on potato dice size." },
  { test: /\bcrisp\b.*\b(griddle|pan|tortilla)|\bdip tortillas\b/i, minutes: 10, label: "~10 min (estimated)",
    tip: "Crisping filled tacos goes a few at a time on the griddle, about 2–3 minutes per side; total depends on how many batches." },
  { test: /\bcook noodles\b|\bper package\b/i, minutes: 10, label: "~10 min (estimated — per package)",
    tip: "Cook the noodles while the soup simmers so both finish together; drain just before adding." },
  { test: /\bmarinat/i, minutes: 10, label: "~10 min (estimated — no time stated)",
    tip: "No marinating time is stated, so the timeline allows a short one while you prep the coating; longer (30 min to a few hours, refrigerated) only helps." },
  { test: /\bspin\b.*\b(ice cream|respin)|\brespin\b|\bmix-in cycle\b|\brun mix-in\b/i, minutes: 3, label: "~2–3 min (estimated)",
    tip: "A Creami cycle takes about 2 minutes; respin only if it comes out powdery." },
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
  { test: /\b(divide|shape)\b.*\b(rolls?|balls?|dough)\b/i, minutes: 8, label: "~8 min (estimated)",
    tip: "Divide by weight if you can, then shape into tight balls with a cupped hand so they rise evenly." },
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
 * Steps that bundle active work around a stated wait ("mix, coat and
 * marinate 30 minutes", "cool 15, spread the jam") add a small labelled
 * allowance for the active part instead of pretending it's instant.
 * "Half at a time" air-frying is two batches and takes twice as long.
 */
export function durationForStep(
  text: string,
  kind: StepKind
): { label: string; minutes: number; estimated: boolean; tip: string | null } {
  const stated = parseDurationLabel(text);
  const parsed = parseMinutes(text);
  const guidance = guidanceForStep(text);
  if (stated && parsed != null) {
    let minutes = parsed;
    let label = stated;
    let estimated = false;
    if (/\bhalf at a time\b|\bin (two|2) batches\b/i.test(text)) {
      minutes = parsed * 2;
      label = `${stated} × 2 batches (half at a time)`;
    } else if (/\bmarinat/i.test(text) && /\b(mix|coat)\b/i.test(text)) {
      minutes = parsed + 5;
      label = `${stated} marinating + ~5 min mixing/coating (estimated)`;
      estimated = true;
    } else if (/\bpeel and cube\b.*\bboil\b.*\bmash\b/i.test(text)) {
      minutes = parsed + 8;
      label = `${stated} boiling + ~8 min peeling/mashing (estimated)`;
      estimated = true;
    } else if (/\bcool\b.*\bspread\b/i.test(text)) {
      minutes = parsed + 3;
      label = `${stated} cooling + ~3 min spreading (estimated)`;
      estimated = true;
    } else if (/\brest\b.*\bspread\b/i.test(text)) {
      minutes = parsed + 5;
      label = `${stated} resting + ~5 min spreading (estimated)`;
      estimated = true;
    } else if (/\btop with\b.*\brest\b.*\bcut\b/i.test(text)) {
      minutes = parsed + 3;
      label = `${stated} resting + ~3 min topping/cutting (estimated)`;
      estimated = true;
    } else if (/^\s*scatter\b.*\bbake\b/i.test(text)) {
      minutes = parsed + 3;
      label = `~3 min scattering (estimated) + ${stated} baking`;
      estimated = true;
    } else if (/\bfold in\b.*\bstand\b/i.test(text)) {
      minutes = parsed + 2;
      label = `~2 min folding (estimated) + ${stated} standing`;
      estimated = true;
    } else if (/\bsaut/i.test(text) && /\buntil (nearly )?browned\b/i.test(text)) {
      minutes = parsed + 8;
      label = `${stated} + ~8 min browning (estimated)`;
      estimated = true;
    } else if (/^\s*boil, then simmer\b/i.test(text)) {
      minutes = parsed + 5;
      label = `~5 min to boil (estimated) + ${stated} simmering`;
      estimated = true;
    }
    return { label, minutes, estimated, tip: guidance?.tip ?? null };
  }
  if (/\ba few minutes\b/i.test(text))
    return { label: "~3 min (estimated)", minutes: 3, estimated: true, tip: guidance?.tip ?? null };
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
  if (
    /(pre)?heat (the )?oven|oven to \d|raise the oven/.test(s) &&
    !/\b(roast|bake|broil)\b[^.]*\b(minutes?|hours?)\b/.test(s)
  )
    return "preheat";
  // "Sear the chuck roast" — roast is the cut of meat, not the method.
  const method = s.replace(/\b(chuck|pot|beef|pork) roast\b/g, "$1");
  const ovenCook =
    /\b(roast|bake|broil|air[- ]?fry)\b/.test(method) ||
    /\breturn to the oven\b/.test(s) ||
    (/\boven\b/.test(s) && parseTempF(text) != null);
  const stovetop =
    /\b(boil|simmer|sear|fry|sauté|saute|steam|poach|blanch|braise)\b/.test(s) ||
    /\b(pan|skillet|pot|saucepan|wok|griddle)\b/.test(s);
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

/** Long freeze/chill that separates make-ahead prep from serving day. */
function isMakeAhead(text: string, minutes: number | null): boolean {
  if (/\bovernight\b/i.test(text) && /\b(freeze|refrigerat\w*|chill\w*)/i.test(text)) return true;
  if (/\bfreeze (solid|until solid)\b/i.test(text)) return true;
  return (
    /\b(freeze|freezer|refrigerat\w*|chill\w*)/i.test(text) && (minutes ?? 0) >= 180
  );
}

export function analyzeRecipe(recipe: Recipe, multiplier = 1): RecipePlan {
  const steps: ParsedStep[] = recipe.steps.map((text, i) => {
    const kind = classifyStep(text, i === recipe.steps.length - 1);
    const minutes = parseMinutes(text);
    const makeAhead = isMakeAhead(text, minutes);
    let duration = durationForStep(text, kind);
    // "1 hour per pound" with no weight stated is not 1 hour total.
    if (/\bper pound\b/i.test(text) && minutes != null) {
      const lb = recipe.ingredients.find(
        (ing) => ing.unit === "lb" && ing.quantity != null
      )?.quantity;
      const assumed = lb ?? 3;
      duration = {
        label: `~${minutes / 60} h per lb — weight not stated, timeline assumes ~${assumed} lb = ~${(minutes * assumed) / 60} h (estimated)`,
        minutes: minutes * assumed,
        estimated: true,
        tip: "The recipe times this by weight but doesn't state the roast's weight, so the timeline assumes about 3 lb. A bigger roast needs proportionally longer — go by fall-apart tenderness, not the clock.",
      };
    }
    if (makeAhead) {
      // Active work bundled before the wait ("blend base, freeze 16 h")
      // still happens now; the wait itself is separated, not scheduled.
      const active = /\b(blend|mix|whisk|fold|stir)\b/i.test(text)
        ? guidanceForStep(text)?.minutes ?? 3
        : 0;
      const waitLabel =
        minutes != null && minutes >= 180
          ? `at least ${Math.round(minutes / 60)} h`
          : /\bovernight\b/i.test(text)
            ? "overnight"
            : "until solid (overnight is safest)";
      duration = {
        label: `${active ? `~${active} min active (estimated) + ` : ""}make ahead: ${/\bfreeze/i.test(text) ? "freeze" : "chill"} ${waitLabel} — not counted in the timeline total`,
        minutes: active,
        estimated: true,
        tip: "Start this well ahead. The timeline resumes after the freeze/chill, and its total excludes this wait.",
      };
    }
    return {
      text,
      kind,
      tempF: parseTempF(text),
      minutes,
      passive:
        /\b(rise|rising|proof|rest|marinat|soak|stand)\b/i.test(text) &&
        (minutes ?? 0) >= 15,
      makeAhead,
      meanwhile: /^\s*(meanwhile|while)\b/i.test(text) || /\bseparately\b/i.test(text),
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
  // A long braise in a covered dish after the oven was heated is oven
  // time at that temperature, not prep (red-wine beef pie: braise
  // 2.5–3.5 h at 325°F, then bake at 400°F, then 425°F).
  let heatTemp: number | null = null;
  for (const st of steps) {
    if (st.kind === "preheat" || st.kind === "oven") {
      if (st.tempF != null) heatTemp = st.tempF;
    } else if (
      heatTemp != null &&
      /\bbraise\b/i.test(st.text) &&
      (st.minutes ?? 0) >= 60
    ) {
      st.kind = "oven";
      st.tempF = st.tempF ?? heatTemp;
    }
  }
  const ovenSteps = steps.filter((s) => s.kind === "oven");
  const ovenMinutes = ovenSteps.reduce((sum, s) => sum + s.durationMinutes, 0);
  return {
    recipe,
    multiplier,
    steps,
    ovenTempF: ovenSteps.find((s) => s.tempF != null)?.tempF ?? null,
    ovenMinutes,
    ovenPans: ovenSteps.length
      ? Math.max(...ovenSteps.map((s) => parsePanCount(s.text)))
      : 0,
    estimated: steps.some(
      (s) => (s.minutes == null || s.makeAhead) && s.kind !== "preheat"
    ),
  };
}

const est = (s: ParsedStep) => s.durationMinutes;
const round = (n: number) => Math.max(0, Math.round(n));
const isAirFryer = (p: RecipePlan) =>
  p.steps.some((s) => s.kind === "oven" && /air[- ]?fry/i.test(s.text));

/**
 * Normalise a recipe's steps for scheduling: a preheat step that bundles
 * real work ("Heat oven to 400F. Shred the sprouts…", "Cover and proof
 * 1 hour; heat oven to 375°F") keeps the work as a prep step at its
 * place in the sequence; a pure preheat step is dropped (the plan adds
 * its own timed preheat entry). Step indices are preserved.
 */
function schedulableSteps(
  p: RecipePlan
): { step: ParsedStep; index: number }[] {
  const out: { step: ParsedStep; index: number }[] = [];
  p.steps.forEach((s, index) => {
    if (s.kind !== "preheat") {
      out.push({ step: s, index });
      return;
    }
    const rest = s.text
      .replace(/^(pre)?heat (the )?oven to \d+°?\s*F?\s+and\s+/i, "")
      .split(/(?<=[.;])\s+/)
      .filter((sent) => !/(pre)?heat (the )?oven|oven to \d/i.test(sent))
      .join(" ")
      .trim();
    if (!rest) return;
    const duration = durationForStep(rest, "prep");
    const minutes = parseMinutes(rest);
    out.push({
      index,
      step: {
        ...s,
        kind: "prep",
        text: rest,
        minutes,
        passive:
          /\b(rise|rising|proof|rest|marinat|soak|stand)\b/i.test(rest) &&
          (minutes ?? 0) >= 15,
        amounts: amountsForStep(p.recipe, rest, p.multiplier),
        durationLabel: duration.label,
        durationMinutes: duration.minutes,
        tip: duration.tip,
      },
    });
  });
  return out;
}

/**
 * Does a non-oven step after an oven step depend on the cooked dish
 * (cool it, uncover it, toss it hot, rest and spread over it), or is it
 * an independent component (dressing, sauce, whipped feta) that can be
 * made during the oven wait?
 */
function dependsOnOvenDish(s: ParsedStep): boolean {
  if (s.kind === "finish") return true;
  return /\b(uncover|cool\b|rest the|toss the hot|hot (carrots|potatoes|skewers|dish)|coat .* skewers|pour over|spread .* over|top with|combine with)\b/i.test(
    s.text
  );
}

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
    index: number,
    text = s.text
  ) =>
    push({
      minute,
      kind,
      recipeTitle: p.recipe.title,
      recipeId: p.recipe.id,
      stepIndex: index,
      text,
      estimated: s.minutes == null || s.makeAhead,
      amounts: s.amounts,
      durationLabel: s.durationLabel,
      durationMinutes: s.durationMinutes,
      tip: s.tip,
    });

  // Prep the recipes assume but never schedule: nuts listed as "toasted"
  // and wooden skewers that need soaking. Surface them up front with
  // amounts and times, instead of leaving Brian to guess mid-cook.
  const soakDishes = new Set<string>();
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
        recipeId: p.recipe.id,
        text: `Toast the nuts (${names}) in a dry pan over medium heat, each kind separately.`,
        amounts: nuts.map((i) => formatAmount(i, p.multiplier)),
        durationLabel: guidance ? `${guidance.label} each (estimated)` : "~3–5 min each (estimated)",
        durationMinutes: guidance?.minutes ?? 4,
        tip:
          guidance?.tip ??
          "Toast in a dry pan over medium heat until fragrant and a shade darker; tip onto a plate so they stop cooking.",
      });
    }
    const skewers = p.recipe.ingredients.filter((i) => /wooden skewer/i.test(i.item));
    if (skewers.length && !p.steps.some((s) => /soak/i.test(s.text))) {
      soakDishes.add(p.recipe.id);
      push({
        minute: 0,
        kind: "prep",
        recipeTitle: p.recipe.title,
        recipeId: p.recipe.id,
        text: "Soak the wooden skewers in water.",
        amounts: skewers.map((i) => formatAmount(i, p.multiplier)),
        durationLabel: "30 min",
        durationMinutes: 30,
        tip: "At least 30 minutes soaking stops wooden skewers burning in the oven — start them first, they sit unattended. Threading waits until they're soaked.",
      });
    }
  }

  for (const p of plans)
    for (const s of p.steps)
      if (s.makeAhead)
        notes.push(
          `“${p.recipe.title}” is make-ahead: ${/\bfreeze/i.test(s.text) ? "freeze" : "chill"} well ahead (${s.durationLabel.replace(/^.*?make ahead: /, "")}). The timeline total excludes that wait; steps after it are marked as after freezing/chilling.`
        );
      else if (s.passive && (s.minutes ?? 0) >= 45)
        notes.push(
          `“${p.recipe.title}” includes a long hands-off step (${s.durationLabel}) — it's counted in the timeline total, so start it on time even though you're not actively working.`
        );
  for (const p of plans)
    if (p.multiplier !== 1)
      notes.push(
        `“${p.recipe.title}” is ×${p.multiplier} — times assume one batch; a bigger batch may need a second pan or a few extra minutes.`
      );

  let serveMinute = 0;
  const trackEnd = (minute: number, minutes: number) => {
    serveMinute = Math.max(serveMinute, minute + minutes);
  };

  /**
   * Schedule one dish as a strict sequence of its own steps: prep in
   * order, each oven segment in order (with temperature changes and the
   * between-steps that depend on the dish), meanwhile/independent work
   * during oven waits, finish steps after the last oven-out. Used for
   * multi-stage oven dishes, no-oven dishes, and make-ahead dishes.
   * Returns the minute the dish is done (ready to serve).
   */
  const scheduleChain = (p: RecipePlan, startAt: number): number => {
    const items = schedulableSteps(p);
    let cursor = startAt;
    let ovenTemp: number | null = null;
    let afterMakeAhead = false;
    let preheatPlaced = false;
    let prevStart = startAt;
    let prevEnd = startAt;
    const prefix = () =>
      afterMakeAhead
        ? `After ${p.steps.some((s) => s.makeAhead && /freeze/i.test(s.text)) ? "freezing" : "chilling"}: `
        : "";
    for (let i = 0; i < items.length; i++) {
      const { step: s, index } = items[i];
      if (s.kind === "oven") {
        const temp: number = s.tempF ?? ovenTemp ?? 400;
        if (!preheatPlaced) {
          preheatPlaced = true;
          const air = /air[- ]?fry/i.test(s.text);
          const ready = air ? 4 : 12;
          // Oven-in waits for both the prep sequence and a hot oven.
          cursor = Math.max(cursor, startAt + ready);
          push({
            minute: cursor > startAt + ready + 8 ? cursor - ready : startAt,
            kind: "preheat",
            recipeTitle: "",
            text: air
              ? `Heat the air fryer to ${temp}°F.`
              : `Heat the oven to ${temp}°F.`,
            durationLabel: air ? "~3–5 min (estimated)" : "10–15 min (estimated)",
            durationMinutes: ready,
            tip: air
              ? "A short preheat helps the coating crisp instead of steaming."
              : "Most ovens need 10–15 minutes to truly reach temperature, even after the beep.",
          });
        } else if (ovenTemp != null && temp !== ovenTemp) {
          push({
            minute: cursor,
            kind: "temp-change",
            recipeTitle: "",
            text: `Change the oven to ${temp}°F.`,
            durationLabel: "~5 min (estimated)",
            durationMinutes: 5,
            tip: "The dish can stay in while the oven climbs; give it a few minutes to settle at the new temperature.",
          });
        }
        ovenTemp = temp;
        const ovenIn = cursor;
        pushStep(ovenIn, "oven-in", p, s, index, prefix() + s.text);
        const ovenOut = ovenIn + est(s);
        // Meanwhile / independent-component steps that follow run during
        // this oven segment, in order, on a parallel track. The first
        // step that depends on the cooked dish (or the next oven step)
        // ends the during-work.
        let duringCursor = ovenIn + 2;
        let j = i + 1;
        for (; j < items.length; j++) {
          const next = items[j].step;
          if (next.kind === "oven" || next.makeAhead) break;
          if (!next.meanwhile && dependsOnOvenDish(next)) break;
          // A meanwhile step and the independent steps that belong to it
          // (simmer the jam, then rest it) run during the wait; a plain
          // independent component (blend the feta) does too.
          pushStep(duringCursor, next.kind, p, next, items[j].index, prefix() + next.text);
          duringCursor += est(next);
          trackEnd(duringCursor, 0);
        }
        const nextIsOven = j < items.length && items[j].step.kind === "oven";
        if (!nextIsOven) {
          push({
            minute: ovenOut,
            kind: "oven-out",
            recipeTitle: p.recipe.title,
            recipeId: p.recipe.id,
            text: `Take the ${p.recipe.title} out of the oven.`,
            durationLabel: "~1 min",
            durationMinutes: 1,
            tip: "Check doneness a few minutes before this point — ovens vary, and carryover heat finishes the job.",
          });
        }
        // Sequential work resumes when both the oven segment and any
        // during-work it depends on are done.
        cursor = Math.max(ovenOut, duringCursor > ovenIn + 2 ? duringCursor : 0);
        if (j >= items.length) cursor = Math.max(cursor, ovenOut + 1);
        prevStart = ovenIn;
        prevEnd = ovenOut;
        i = j - 1;
        continue;
      }
      // Threading waits for the skewer soak that started at minute 0.
      if (soakDishes.has(p.recipe.id) && /\bthread\b/i.test(s.text))
        cursor = Math.max(cursor, 30);
      // "Cook noodles separately" runs alongside the previous long step
      // instead of after it; the next sequential step waits for both.
      if (s.meanwhile && prevEnd > cursor - est(s) && prevEnd - prevStart >= 10) {
        const start = Math.max(startAt, prevStart + 2);
        pushStep(start, s.kind, p, s, index, prefix() + s.text);
        cursor = Math.max(prevEnd, start + est(s));
        prevStart = start;
        prevEnd = cursor;
        continue;
      }
      pushStep(cursor, s.kind, p, s, index, prefix() + s.text);
      prevStart = cursor;
      cursor += est(s);
      prevEnd = cursor;
      if (s.makeAhead) {
        push({
          minute: cursor,
          kind: "note",
          recipeTitle: p.recipe.title,
          recipeId: p.recipe.id,
          text: `Make ahead: ${/\bfreeze/i.test(s.text) ? "freeze" : "chill"} as directed. Timeline minutes from here are counted from when it's ready — the wait itself is not in the total.`,
          durationLabel: s.durationLabel,
          durationMinutes: 0,
          tip: s.tip,
        });
        afterMakeAhead = true;
      }
    }
    trackEnd(cursor, 0);
    return cursor;
  };

  // Dishes with several oven stages (braise → bake → broil, bake →
  // uncover → return) cannot be merged into a temperature group; they
  // run as their own sequence. Single-stage oven dishes group by
  // temperature and stagger to finish together.
  const ovenSegmentCount = (p: RecipePlan) =>
    p.steps.filter((s) => s.kind === "oven").length;
  const chainDishes = plans.filter(
    (p) => p.ovenMinutes > 0 && ovenSegmentCount(p) > 1
  );
  const groupDishes = plans.filter(
    (p) => p.ovenMinutes > 0 && ovenSegmentCount(p) === 1
  );
  const noOven = plans.filter((p) => p.ovenMinutes === 0);

  let cursor = 0;
  for (const dish of chainDishes) {
    if (plans.length > 1)
      notes.push(
        `“${dish.recipe.title}” has several oven stages at different temperatures, so it runs as its own sequence first; other oven dishes follow it rather than sharing the oven mid-stage.`
      );
    cursor = scheduleChain(dish, cursor);
  }

  const ovenDishes = [...groupDishes].sort(
    (a, b) => b.ovenMinutes - a.ovenMinutes
  );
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

  const ovenGroups: OvenGroup[] = [
    ...chainDishes.map((d) => ({
      tempF: d.ovenTempF ?? 400,
      titles: [d.recipe.title],
      minutes: round(d.ovenMinutes),
    })),
    ...phases.map((p) => ({
      tempF: p.tempF,
      titles: p.dishes.map((d) => d.recipe.title),
      minutes: round(p.minutes),
    })),
  ];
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

  // Split a single-stage dish into prep (before its oven step, in order),
  // during-work (meanwhile / independent components after it) and finish
  // work (depends on the cooked dish), preserving step order in each.
  const splitSteps = (p: RecipePlan) => {
    const items = schedulableSteps(p);
    const ovenIdx = items.findIndex(({ step }) => step.kind === "oven");
    const prep = ovenIdx === -1 ? items : items.slice(0, ovenIdx);
    const oven = ovenIdx === -1 ? null : items[ovenIdx];
    const after = ovenIdx === -1 ? [] : items.slice(ovenIdx + 1);
    const during: typeof after = [];
    const finish: typeof after = [];
    let finishing = false;
    for (const item of after) {
      if (!finishing && (item.step.meanwhile || !dependsOnOvenDish(item.step)))
        during.push(item);
      else {
        finishing = true;
        finish.push(item);
      }
    }
    return { prep, oven, during, finish };
  };

  if (phases.length) {
    const firstPhase = phases[0];
    const first = firstPhase.dishes[0];
    const firstPrep = splitSteps(first).prep;
    const firstPrepMins = firstPrep.reduce((sum, { step }) => sum + est(step), 0);
    const air = isAirFryer(first);
    const ready = air ? 4 : 12;
    // The first dish goes in only when its full prep sequence is done
    // (boil + smash, marinate + coat, rise + proof) and the oven is hot.
    // Prep is timed to finish at oven-in, so a long hands-off prep
    // doesn't idle at the start.
    let ovenInFirst = Math.max(cursor + firstPrepMins, cursor + ready);
    if (soakDishes.has(first.recipe.id)) {
      let offset = 0;
      for (const { step } of firstPrep) {
        if (/\bthread\b/i.test(step.text))
          ovenInFirst = Math.max(ovenInFirst, 30 - offset + firstPrepMins);
        offset += est(step);
      }
    }
    push({
      minute: ovenInFirst > cursor + ready + 8 ? ovenInFirst - ready : cursor,
      kind: "preheat",
      recipeTitle: "",
      text: air
        ? `Heat the air fryer to ${firstPhase.tempF}°F.`
        : `Heat the oven to ${firstPhase.tempF}°F.`,
      durationLabel: air ? "~3–5 min (estimated)" : "10–15 min (estimated)",
      durationMinutes: ready,
      tip: air
        ? "A short preheat helps the coating crisp instead of steaming."
        : "Most ovens need 10–15 minutes to truly reach temperature, even after the beep. Start this first, then prep while it heats.",
    });
    let t = ovenInFirst - firstPrepMins;
    for (const { step, index } of firstPrep) {
      if (soakDishes.has(first.recipe.id) && /\bthread\b/i.test(step.text))
        t = Math.max(t, 30);
      pushStep(t, step.kind, first, step, index);
      t += est(step);
    }
    cursor = Math.max(ovenInFirst, t);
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
    if (phaseIdx > 0 || chainDishes.length) {
      push({
        minute: phase.start,
        kind: "temp-change",
        recipeTitle: "",
        text: `Change the oven to ${phase.tempF}°F.`,
        durationLabel: "~5 min (estimated)",
        durationMinutes: 5,
        tip: "Give the oven about 5 minutes to settle at the new temperature.",
      });
    }
    for (const dish of phase.dishes) {
      const parts = splitSteps(dish);
      let ovenIn = basePhaseEnd - dish.ovenMinutes;
      if (consolidateAt != null && dish !== multiPan && ovenIn < consolidateAt)
        ovenIn = consolidateAt;
      const isFirstDish = phaseIdx === 0 && dish === phase.dishes[0] && !chainDishes.length;
      if (!isFirstDish) {
        // Prep timed to finish just as the dish goes in — i.e. during the
        // previous dish's oven wait (or the previous phase). If the prep
        // sequence is longer than the wait, oven-in slips rather than
        // prep starting before the cook is free or finishing late.
        const prepMins = parts.prep.reduce((sum, { step }) => sum + est(step), 0);
        const earliestPrepStart = phaseIdx === 0 ? phase.start : 0;
        if (ovenIn - prepMins < earliestPrepStart)
          ovenIn = earliestPrepStart + prepMins;
        // Threading waits for the 30-minute skewer soak from minute 0.
        if (soakDishes.has(dish.recipe.id)) {
          let offset = 0;
          for (const { step } of parts.prep) {
            if (/\bthread\b/i.test(step.text))
              ovenIn = Math.max(ovenIn, 30 - offset + prepMins);
            offset += est(step);
          }
        }
        let t = ovenIn - prepMins;
        for (const { step, index } of parts.prep) {
          pushStep(t, step.kind, dish, step, index);
          t += est(step);
        }
      } else {
        ovenIn = phase.start;
      }
      const dishEnd = ovenIn + dish.ovenMinutes;
      if (dishEnd > phaseEnd) phaseEnd = dishEnd;
      if (parts.oven)
        pushStep(ovenIn, "oven-in", dish, parts.oven.step, parts.oven.index);
      if (consolidateAt != null && dish === multiPan) {
        push({
          minute: consolidateAt,
          kind: "note",
          recipeTitle: dish.recipe.title,
          recipeId: dish.recipe.id,
          text: `Consolidate the ${dish.recipe.title} from ${dish.ovenPans} sheets onto 1 — it has shrunk by now, and that frees a rack for the next dish instead of crowding ${totalPans} pans into a 2-rack oven.`,
          durationLabel: "~2 min (estimated)",
          durationMinutes: 2,
          tip: "If it still piles up in a mound, leave it on 2 sheets a few more minutes rather than steaming it.",
        });
      }
      // Independent components / meanwhile work while this dish cooks.
      let duringCursor = ovenIn + 5;
      for (const { step, index } of parts.during) {
        pushStep(duringCursor, step.kind, dish, step, index);
        duringCursor += est(step);
      }
      push({
        minute: dishEnd,
        kind: "oven-out",
        recipeTitle: dish.recipe.title,
        recipeId: dish.recipe.id,
        text: `Take the ${dish.recipe.title} out of the oven.`,
        durationLabel: "~1 min",
        durationMinutes: 1,
        tip: "Check doneness a few minutes before this point — ovens vary, and carryover heat finishes the job.",
      });
      // Finish steps run in order after oven-out (and after any
      // during-work they need); serve waits for the last one to finish.
      let finishCursor = Math.max(
        dishEnd,
        parts.during.length ? duringCursor : 0
      );
      for (const { step, index } of parts.finish) {
        pushStep(finishCursor, "finish", dish, step, index);
        finishCursor += est(step);
      }
      trackEnd(finishCursor, 0);
      trackEnd(dishEnd, parts.finish.length ? 0 : 1);
    }
    cursor = phaseEnd + (phaseIdx < phases.length - 1 ? 5 : 0); // temp-change allowance
    trackEnd(phaseEnd, 0);
  });

  // Recipes that never use the oven run during the oven wait when there
  // is one; otherwise they simply run in selection order. Each is a
  // strict sequence of its own steps either way.
  let t = phases.length ? phases[0].start : cursor;
  for (const dish of noOven) {
    t = scheduleChain(dish, t);
  }
  trackEnd(t, 0);

  const totalMinutes = round(serveMinute);
  const anyMakeAhead = plans.some((p) => p.steps.some((s) => s.makeAhead));
  push({
    minute: totalMinutes,
    kind: "serve",
    recipeTitle: "",
    text: anyMakeAhead
      ? "Serve — the total excludes the make-ahead freeze/chill above; everything after it is counted from when it's ready."
      : "Serve — everything should land warm at about the same time.",
    estimated: plans.some((p) => p.estimated),
    durationLabel: "~3 min (estimated)",
    durationMinutes: 3,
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
