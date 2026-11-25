import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { RHYTHMS, type Rhythm } from "@/lib/cpr";
import { useI18n } from "@/lib/i18n";

export type Tone = "primary" | "info" | "success" | "warning" | "danger" | "muted";

const toneText: Record<Tone, string> = {
  primary: "text-primary",
  info: "text-info",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  muted: "text-muted-foreground",
};
const toneSoft: Record<Tone, string> = {
  primary: "bg-primary-soft text-accent-foreground",
  info: "bg-info-soft text-info",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  muted: "bg-muted text-muted-foreground",
};
const toneBar: Record<Tone, string> = {
  primary: "bg-primary",
  info: "bg-info",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  muted: "bg-muted-foreground",
};

export function toneForPct(v: number): Tone {
  if (v >= 85) return "success";
  if (v >= 70) return "info";
  if (v >= 50) return "warning";
  return "danger";
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn("rounded-3xl border border-border bg-card p-4 shadow-card", className)}>{children}</section>;
}

export function SectionTitle({ title, action, className }: { title: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-center justify-between gap-2", className)}>
      <h2 className="text-[15px] font-bold">{title}</h2>
      {action}
    </div>
  );
}

export function Pill({ children, tone = "primary", className }: { children: ReactNode; tone?: Tone; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold", toneSoft[tone], className)}>
      {children}
    </span>
  );
}


export function StatCard({
  label,
  value,
  unit,
  icon: Icon,
  tone = "primary",
  hint,
  compact = false,
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  icon?: LucideIcon;
  tone?: Tone;
  hint?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-2xl border border-border bg-card shadow-card",
        compact
          ? "flex h-[82px] flex-col justify-between p-2.5 landscape:h-[76px]"
          : "p-3.5"
      )}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          {label}
        </span>

        {Icon && (
          <span
            className={cn(
              "grid shrink-0 place-items-center rounded-full",
              compact ? "size-6" : "size-7",
              toneSoft[tone]
            )}
          >
            <Icon className={compact ? "size-3" : "size-3.5"} />
          </span>
        )}
      </div>

      <div className="flex min-w-0 items-baseline gap-1">
        <span
          className={cn(
            "font-mono font-bold tabular-nums",
            compact ? "text-xl" : "text-2xl",
            toneText[tone]
          )}
        >
          {value}
        </span>

        {unit && (
          <span className="text-xs font-semibold text-muted-foreground">
            {unit}
          </span>
        )}
      </div>

      {hint && (
        <div className="text-[11px] text-muted-foreground">{hint}</div>
      )}
    </div>
  );
}

export function ProgressRow({ label, value, tone }: { label: string; value: number; tone?: Tone }) {
  const t = tone ?? toneForPct(value);
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs font-semibold">
        <span className="text-muted-foreground">{label}</span>
        <span className={cn("font-mono", toneText[t])}>{value}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full transition-all", toneBar[t])} style={{ width: `${Math.min(100, value)}%` }} />
      </div>
    </div>
  );
}

export function ScoreRing({ score, size = 132, label }: { score: number; size?: number; label?: string }) {
  const { t } = useI18n();
  const r = (size - 14) / 2;
  const circ = 2 * Math.PI * r;
  const tone = toneForPct(score);
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={12} className="fill-none stroke-muted" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={12}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - Math.min(100, score) / 100)}
          className={cn("fill-none transition-all duration-700", {
            "stroke-success": tone === "success",
            "stroke-info": tone === "info",
            "stroke-warning": tone === "warning",
            "stroke-danger": tone === "danger",
          })}
        />
      </svg>
      <div className="absolute text-center">
        <div className="font-mono text-3xl font-bold tabular-nums">{score}</div>
        <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{label ?? t("m.overall")}</div>
      </div>
    </div>
  );
}

export function RhythmPicker({ value, onChange, disabled }: { value: Rhythm; onChange: (r: Rhythm) => void; disabled?: boolean }) {
  const { t } = useI18n();
  return (
    <div role="radiogroup" aria-label={t("prac.rhythm")} className="grid grid-cols-3 gap-2">
      {RHYTHMS.map((r) => {
        const active = r === value;
        return (
          <button
            key={r}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(r)}
            disabled={disabled}
            className={cn(
              "relative rounded-2xl border-2 px-2 py-3 text-center transition disabled:opacity-60",
              active ? "border-primary bg-primary text-primary-foreground shadow-glow" : "border-border bg-card hover:border-primary/40",
            )}
          >
            {active && (
              <span className="absolute right-2 top-2 grid size-4 place-items-center rounded-full bg-primary-foreground text-primary">
                <Check className="size-3" strokeWidth={3} />
              </span>
            )}
            <div className="font-mono text-2xl font-bold">{r}</div>
            <div className={cn("text-[11px] font-semibold", active ? "text-primary-foreground/80" : "text-muted-foreground")}>
              {t("common.cpm")}
            </div>
          </button>
        );
      })}
    </div>
  );
}

export function Initials({ name, className }: { name: string; className?: string }) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const text = (parts[0]?.[0] ?? "?") + (parts[1]?.[0] ?? "");
  return (
    <span className={cn("grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-bold uppercase text-accent-foreground", className)}>
      {text}
    </span>
  );
}

export function EmptyState({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-dashed border-border bg-card px-6 py-10 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-primary-soft text-accent-foreground">
        <Icon className="size-6" />
      </span>
      <h3 className="mt-3 font-bold">{title}</h3>
      <p className="mt-1 max-w-xs text-sm text-muted-foreground">{text}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SampleBadge() {
  return <Pill tone="warning">Sample data</Pill>;
}
