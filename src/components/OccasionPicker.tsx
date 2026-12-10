"use client";

import { usePathname, useRouter } from "next/navigation";
import type { Occasion } from "@/lib/occasions";
import { formatDate } from "@/lib/occasions";

/** Search-bar style pill: the occasion you're planning for, with a countdown. */
export function OccasionPicker({ occasions, current, daysLabel }: { occasions: Occasion[]; current: string; daysLabel?: string }) {
  const router = useRouter();
  const path = usePathname();
  const occ = occasions.find((o) => o.key === current);
  return (
    <label className="relative flex h-[52px] min-w-0 flex-1 items-center gap-2.5 rounded-full bg-sage pl-4 pr-4">
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" className="shrink-0">
        <path d="M4 17c1-7 4-12 9-12 4 0 6 3 6 6-2-1-4-1-5 0 1 2 2 4 2 6z" fill="#d9534f" />
        <rect x="3" y="16" width="16" height="4" rx="2" fill="#f1f1f1" />
        <circle cx="19.5" cy="12" r="2.2" fill="#f1f1f1" />
      </svg>
      <span className="min-w-0 flex-1 truncate text-base">
        {occ?.label ?? "Pick an occasion"}
        {daysLabel && <span className="text-body"> · {daysLabel}</span>}
      </span>
      <svg className="shrink-0 text-body" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
        <path d="M6 9l6 6 6-6" />
      </svg>
      <span className="sr-only">Occasion</span>
      <select
        value={current}
        onChange={(e) => router.push(`${path}?o=${encodeURIComponent(e.target.value)}`)}
        className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0"
      >
        {occasions.map((o) => (
          <option key={o.key} value={o.key}>
            {o.label} · {formatDate(o.date)}
          </option>
        ))}
      </select>
    </label>
  );
}
