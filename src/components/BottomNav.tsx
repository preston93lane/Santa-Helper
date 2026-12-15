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

/** Flat tab bar. Not position: fixed (iOS Safari drifts fixed bars); it sits under the scroll box. */
export function BottomNav() {
  const path = usePathname();
  const params = useSearchParams();
  const o = params.get("o");
  return (
    <nav aria-label="Main" className="shrink-0 border-t border-line bg-[#141d18] pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid max-w-xl grid-cols-4 px-2 pb-2 pt-2.5">
        {TABS.map(({ href, label, Icon, match }) => {
          const active = match(path);
          return (
            <Link
              key={href}
              href={o && href !== "/me" ? `${href}?o=${encodeURIComponent(o)}` : href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-12 flex-col items-center justify-center gap-1 text-xs ${active ? "font-semibold text-ink" : "text-body hover:text-ink"}`}
            >
              <span className={`flex h-8 w-16 items-center justify-center rounded-full ${active ? "bg-tonal text-tonal-ink" : ""}`}>
                <Icon size={20} />
              </span>
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
