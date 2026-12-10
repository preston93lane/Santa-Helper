"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { CalendarIcon, GiftIcon, PeopleIcon, StarIcon } from "./icons";

const TABS = [
  { href: "/", label: "People", Icon: PeopleIcon, match: (p: string) => p === "/" || p.startsWith("/people") || p.startsWith("/games") },
  { href: "/gifts", label: "Gifts", Icon: GiftIcon, match: (p: string) => p.startsWith("/gifts") },
  { href: "/occasions", label: "Occasions", Icon: CalendarIcon, match: (p: string) => p.startsWith("/occasions") },
  { href: "/me", label: "My list", Icon: StarIcon, match: (p: string) => p.startsWith("/me") },
];

/** Floating frosted tab bar. Not position: fixed (iOS Safari drifts fixed bars); it sits under the scroll box. */
export function BottomNav() {
  const path = usePathname();
  const params = useSearchParams();
  const o = params.get("o");
  return (
    <nav aria-label="Main" className="shrink-0 px-3 pt-1 pb-[max(env(safe-area-inset-bottom),12px)]">
      <div className="mx-auto grid max-w-xl grid-cols-4 rounded-[28px] border border-white/10 bg-[#142040]/75 p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_18px_44px_rgba(0,0,0,0.5)] backdrop-blur-xl">
        {TABS.map(({ href, label, Icon, match }) => {
          const active = match(path);
          return (
            <Link
              key={href}
              href={o && href !== "/me" ? `${href}?o=${encodeURIComponent(o)}` : href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-[22px] text-[11px] font-semibold transition-colors ${
                active ? "bg-lime/15 text-accent" : "text-body hover:text-ink"
              }`}
            >
              <Icon size={20} />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
