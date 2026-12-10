export interface Ingredient { quantity: number | null; unit: string; item: string; note?: string }
export interface Recipe {
  id: string; title: string; platform: "facebook" | "instagram"; author: string;
  sourceUrl: string; image?: string; category: string; servings: string | null;
  ingredients: Ingredient[]; steps: string[]; notes?: string;
}
