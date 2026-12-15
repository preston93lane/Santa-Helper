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

// People are saved with light pastel colors; on the dark theme each maps to a deeper shade that white text reads on.
const DEEP: Record<string, string> = {
  "#c5edab": "#2e8a6b",
  "#ffc091": "#b8673a",
  "#bdebff": "#3d7fa8",
  "#e2f6d5": "#4f7cc9",
  "#ffe08a": "#a87d2c",
  "#f5c6d0": "#c2577f",
};
const SPARE = ["#2e8a6b", "#b8673a", "#3d7fa8", "#7a5cc2", "#a87d2c", "#c2577f", "#4f7cc9"];
function avatarColor(name: string, color: string | null) {
  if (color && DEEP[color.toLowerCase()]) return DEEP[color.toLowerCase()];
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return SPARE[h % SPARE.length];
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
        style={{ width: size, height: size }}
      />
    );
  return (
    <div
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-full font-medium text-white"
      style={{ width: size, height: size, fontSize: size * 0.42, background: avatarColor(name, color) }}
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

/** A section that opens and closes. Works without JavaScript. `plain` drops the card so rows can stack Gmail-style. */
export function Fold({
  title,
  count,
  dot,
  open = true,
  plain = false,
  className = "",
  children,
}: {
  title: React.ReactNode;
  count?: number;
  dot?: string;
  open?: boolean;
  plain?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <details
      open={open}
      className={`fold ${plain ? "" : "card"} ${className}`}
      style={dot ? ({ "--fold-accent": dot } as React.CSSProperties) : undefined}
    >
      <summary className={`flex min-h-14 items-center gap-3 ${plain ? "px-1.5 pb-2.5 pt-2" : "px-4 py-3.5"}`}>
        <span className="fold-title min-w-0 flex-1">
          <span className="min-w-0 truncate">{title}</span>
        </span>
        {count != null && (
          <span className="rounded-full bg-sage px-2.5 py-0.5 text-xs font-semibold text-body" style={dot ? { background: `${dot}26`, color: dot } : undefined}>
            {count}
          </span>
        )}
        <ChevronDownIcon size={18} className="fold-chev shrink-0 text-body transition-transform" />
      </summary>
      {children}
    </details>
  );
}
