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

export function BottomNav() {
  const path = usePathname();
  const params = useSearchParams();
  const o = params.get("o");
  return (
    <nav
      aria-label="Main"
      className="shrink-0 bg-white border-t border-line pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto flex max-w-xl justify-around py-2">
        {TABS.map(({ href, label, Icon, match }) => {
          const active = match(path);
          return (
            <Link
              key={href}
              href={o && href !== "/me" ? `${href}?o=${encodeURIComponent(o)}` : href}
              aria-current={active ? "page" : undefined}
              className={`flex min-w-16 flex-col items-center gap-0.5 text-xs font-semibold ${active ? "text-ink" : "text-body"}`}
            >
              <span className={`flex h-8 w-14 items-center justify-center rounded-full ${active ? "bg-lime" : ""}`}>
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
