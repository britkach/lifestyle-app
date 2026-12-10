"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { APP_NAME } from "@/lib/app";

const LINKS = [
  { href: "/", label: "Home", icon: "🏠", match: (p: string) => p === "/" },
  { href: "/recipes", label: "Recipes", icon: "🍳", match: (p: string) => p.startsWith("/recipes") || p.startsWith("/shopping") },
  { href: "/workouts", label: "Workouts", icon: "🏋️", match: (p: string) => p.startsWith("/workouts") },
  { href: "/body", label: "Body", icon: "⚖️", match: (p: string) => p.startsWith("/body") },
  { href: "/blood-work", label: "Blood Work", icon: "🩸", match: (p: string) => p.startsWith("/blood-work") },
];

export default function Nav() {
  const pathname = usePathname() ?? "/";
  return (
    <>
      <header className="sticky top-0 bg-cream/90 backdrop-blur border-b border-stone-200 z-10">
        <nav className="mx-auto max-w-5xl px-4 py-3 flex items-center justify-between">
          <Link href="/" className="font-bold text-lg">{APP_NAME}</Link>
          <div className="hidden sm:flex gap-4 text-sm font-medium">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href}
                className={l.match(pathname) ? "text-accent" : "hover:text-accent"}>
                {l.label}
              </Link>
            ))}
          </div>
          <Link href="/shopping" className="sm:hidden text-sm font-medium text-accent">Shopping list</Link>
        </nav>
      </header>
      {/* Mobile bottom nav */}
      <nav aria-label="Sections"
        className="sm:hidden fixed bottom-0 inset-x-0 z-10 bg-white/95 backdrop-blur border-t border-stone-200">
        <div className="grid grid-cols-5">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href}
              className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium whitespace-nowrap ${l.match(pathname) ? "text-accent" : "text-stone-500"}`}>
              <span aria-hidden className="text-lg leading-none">{l.icon}</span>
              {l.label}
            </Link>
          ))}
        </div>
      </nav>
    </>
  );
}
