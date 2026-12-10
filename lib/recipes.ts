import data from "@/data/recipes.json";
import type { Recipe } from "./types";
export const recipes = data as Recipe[];
export const getRecipe = (id: string) => recipes.find((r) => r.id === id);
export const categories = Array.from(new Set(recipes.map((r) => r.category))).sort();
export function fmtQty(q: number): string {
  const frac: [number, string][] = [[0.25,"¼"],[0.333,"⅓"],[0.5,"½"],[0.667,"⅔"],[0.75,"¾"]];
  const whole = Math.floor(q); const rem = q - whole;
  for (const [v,s] of frac) if (Math.abs(rem - v) < 0.04) return (whole ? whole + " " : "") + s;
  return String(Math.round(q * 100) / 100);
}
