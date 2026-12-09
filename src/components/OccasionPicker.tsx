"use client";

import { usePathname, useRouter } from "next/navigation";
import type { Occasion } from "@/lib/occasions";
import { formatDate } from "@/lib/occasions";

export function OccasionPicker({ occasions, current }: { occasions: Occasion[]; current: string }) {
  const router = useRouter();
  const path = usePathname();
  return (
    <label className="relative inline-flex">
      <span className="sr-only">Occasion</span>
      <select
        value={current}
        onChange={(e) => router.push(`${path}?o=${encodeURIComponent(e.target.value)}`)}
        className="h-9 appearance-none rounded-full bg-forest-2 pl-4 pr-9 text-sm font-semibold text-white"
      >
        {occasions.map((o) => (
          <option key={o.key} value={o.key}>
            {o.label} · {formatDate(o.date)}
          </option>
        ))}
      </select>
      <svg className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-white" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
        <path d="M6 9l6 6 6-6" />
      </svg>
    </label>
  );
}
