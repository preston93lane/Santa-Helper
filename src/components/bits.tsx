import Link from "next/link";
import { STATUS_LABEL, STATUS_PILL, stepOf } from "@/lib/status";
import type { GiftStatus } from "@/lib/types";
import { BackIcon, ChevronDownIcon } from "./icons";

export function StatusPill({ status }: { status: GiftStatus }) {
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_PILL[status]}`}>{STATUS_LABEL[status]}</span>;
}

export function Bar({ pct, track = "bg-sage", fill = "bg-accent", h = "h-1.5" }: { pct: number; track?: string; fill?: string; h?: string }) {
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
        <div key={i} className={`h-1.5 rounded-full ${i <= n ? "bg-accent" : "bg-sage"}`} />
      ))}
    </div>
  );
}

export function Avatar({ name, color, photo, size = 44 }: { name: string; color: string | null; photo?: string | null; size?: number }) {
  if (photo)
    return (
      // eslint-disable-next-line @next/next/no-img-element -- small data: URL, nothing to optimize
      <img
        src={photo}
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        className="shrink-0 rounded-full object-cover"
        style={{ width: size, height: size, boxShadow: "0 4px 10px rgba(0,0,0,0.25)" }}
      />
    );
  return (
    <div
      aria-hidden="true"
      className="font-display flex shrink-0 items-center justify-center rounded-full font-bold text-night"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.4,
        background: `radial-gradient(circle at 32% 26%, #ffffff 0%, ${color ?? "#f2c94c"} 58%)`,
        boxShadow: `inset 0 -3px 6px rgba(0,0,0,0.12), 0 0 16px -4px ${color ?? "#f2c94c"}, 0 4px 10px rgba(0,0,0,0.35)`,
      }}
    >
      {name.trim().charAt(0).toUpperCase()}
    </div>
  );
}

export function PageHeader({ title, back, action }: { title: string; back?: string; action?: React.ReactNode }) {
  return (
    <header className="flex items-center gap-2 px-4 pb-3 pt-6">
      {back && (
        <Link href={back} aria-label="Back" className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full hover:bg-glass">
          <BackIcon size={22} />
        </Link>
      )}
      <h1 className="display min-w-0 flex-1 truncate text-4xl">{title}</h1>
      {action}
    </header>
  );
}

/** A card that opens and closes. Works without JavaScript. */
export function Fold({
  title,
  count,
  dot,
  open = true,
  className = "",
  children,
}: {
  title: React.ReactNode;
  count?: number;
  dot?: string;
  open?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <details open={open} className={`fold card ${className}`}>
      <summary className="flex min-h-14 items-center gap-3 px-4 py-3">
        {dot && <span aria-hidden="true" className="h-5 w-1 shrink-0 rounded-full" style={{ background: dot, boxShadow: `0 0 10px ${dot}` }} />}
        <span className="min-w-0 flex-1 font-semibold">{title}</span>
        {count != null && (
          <span className="font-display text-sm font-bold" style={dot ? { color: dot } : undefined}>
            {count}
          </span>
        )}
        <ChevronDownIcon size={18} className="fold-chev shrink-0 text-body transition-transform" />
      </summary>
      {children}
    </details>
  );
}
