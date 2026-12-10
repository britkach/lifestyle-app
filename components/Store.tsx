"use client";
import { createContext, useContext, useEffect, useState, ReactNode } from "react";
// Phase 1 persistence is localStorage only. When Supabase lands, this
// provider is the seam: swap load/save for per-user tables (selections,
// shopping_checks) behind Supabase Auth; component APIs stay the same.
interface Store {
  selections: Record<string, number>;
  checked: string[];
  toggleSelect: (id: string) => void;
  setMultiplier: (id: string, m: number) => void;
  toggleChecked: (key: string) => void;
  clearChecked: () => void;
  clearAll: () => void;
}
const Ctx = createContext<Store | null>(null);
export const useStore = () => { const s = useContext(Ctx); if (!s) throw new Error("Store missing"); return s; };
export default function StoreProvider({ children }: { children: ReactNode }) {
  const [selections, setSelections] = useState<Record<string, number>>({});
  const [checked, setChecked] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      setSelections(JSON.parse(localStorage.getItem("recipe-selections") || "{}"));
      setChecked(JSON.parse(localStorage.getItem("recipe-checked") || "[]"));
    } catch {}
    setReady(true);
  }, []);
  useEffect(() => { if (ready) localStorage.setItem("recipe-selections", JSON.stringify(selections)); }, [selections, ready]);
  useEffect(() => { if (ready) localStorage.setItem("recipe-checked", JSON.stringify(checked)); }, [checked, ready]);
  const store: Store = {
    selections, checked,
    toggleSelect: (id) => setSelections((s) => { const n = { ...s }; if (id in n) delete n[id]; else n[id] = 1; return n; }),
    setMultiplier: (id, m) => setSelections((s) => ({ ...s, [id]: m })),
    toggleChecked: (key) => setChecked((c) => c.includes(key) ? c.filter((k) => k !== key) : [...c, key]),
    clearChecked: () => setChecked([]),
    clearAll: () => { setSelections({}); setChecked([]); },
  };
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
