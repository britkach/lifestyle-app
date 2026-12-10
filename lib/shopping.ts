import { recipes } from "./recipes";
export interface ShopItem { key: string; item: string; unit: string; quantity: number | null; group: string; from: string[] }
const GROUPS: [string, string[]][] = [
  ["Produce", ["carrot","brussels","apple","shallot","parsley","chive","lemon","orange","garlic","onion","celery","potato","bok choy","ginger","tomato","spinach","cilantro","lime","thyme","rosemary","spring onion","dates","chilli","chili","pepper","bay leaves","cinnamon stick"]],
  ["Meat & seafood", ["chicken","beef","sausage","steak","chuck","pepperoni","dumplings"]],
  ["Dairy & eggs", ["cheese","yogurt","yoghurt","cream","butter","egg","milk","feta","mozzarella","parmesan","ricotta","cottage"]],
  ["Bakery & frozen", ["tortilla","tortellini","noodles","frozen","panko","pretzel","oreo","pickles"]],
];
export function groupOf(item: string): string {
  const s = item.toLowerCase();
  for (const [g, words] of GROUPS) if (words.some((w) => s.includes(w))) return g;
  return "Pantry & other";
}
export function buildShoppingList(selections: Record<string, number>): ShopItem[] {
  const map = new Map<string, ShopItem>();
  for (const r of recipes) {
    const m = selections[r.id]; if (!m) continue;
    for (const ing of r.ingredients) {
      const key = ing.item.toLowerCase() + "|" + ing.unit.toLowerCase();
      const qty = ing.quantity == null ? null : ing.quantity * m;
      const ex = map.get(key);
      if (ex) {
        ex.quantity = ex.quantity == null || qty == null ? (ex.quantity ?? qty) : ex.quantity + qty;
        if (!ex.from.includes(r.title)) ex.from.push(r.title);
      } else {
        map.set(key, { key, item: ing.item, unit: ing.unit, quantity: qty, group: groupOf(ing.item), from: [r.title] });
      }
    }
  }
  const order = ["Produce","Meat & seafood","Dairy & eggs","Bakery & frozen","Pantry & other"];
  return Array.from(map.values()).sort((a,b) => order.indexOf(a.group)-order.indexOf(b.group) || a.item.localeCompare(b.item));
}
