import Link from "next/link";
import { STATUS_LABEL, STATUS_PILL, stepOf } from "@/lib/status";
import type { GiftStatus } from "@/lib/types";
import { BackIcon } from "./icons";

export function StatusPill({ status }: { status: GiftStatus }) {
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_PILL[status]}`}>{STATUS_LABEL[status]}</span>;
}

export function Bar({ pct, track = "bg-sage", fill = "bg-forest", h = "h-1.5" }: { pct: number; track?: string; fill?: string; h?: string }) {
  const w = Math.max(0, Math.min(100, Math.round(pct)));
  return (
    <div className={`${h} rounded-full ${track}`} role="presentation">
      <div className={`${h} rounded-full ${fill}`} style={{ width: `${w}%` }} />
    </div>
  );
}

export function Steps({ status }: { status: GiftStatus }) {
  const n = stepOf(status);
  return (
    <div className="grid grid-cols-5 gap-1" aria-label={`Step ${n} of 5: ${STATUS_LABEL[status]}`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className={`h-1.5 rounded-full ${i <= n ? "bg-forest" : "bg-sage"}`} />
      ))}
    </div>
  );
}

export function Avatar({ name, color, size = 44 }: { name: string; color: string | null; size?: number }) {
  return (
    <div
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-full font-black text-forest"
      style={{ width: size, height: size, background: color ?? "#e2f6d5", fontSize: size * 0.38 }}
    >
      {name.trim().charAt(0).toUpperCase()}
    </div>
  );
}

export function PageHeader({ title, back, action }: { title: string; back?: string; action?: React.ReactNode }) {
  return (
    <header className="flex items-center gap-2 px-4 pb-3 pt-6">
      {back && (
        <Link href={back} aria-label="Back" className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full hover:bg-white">
          <BackIcon size={22} />
        </Link>
      )}
      <h1 className="display min-w-0 flex-1 truncate text-4xl">{title}</h1>
      {action}
    </header>
  );
}
