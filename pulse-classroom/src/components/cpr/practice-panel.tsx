import { Activity, Gauge, Hash, Ruler, Target } from "lucide-react";
import type { useCompressionEngine } from "@/hooks/use-compression-engine";
import { formatDuration, isDepthOk, isRateOk } from "@/lib/cpr";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Mannequin } from "./mannequin";
import { StatCard, type Tone } from "./widgets";

type Engine = ReturnType<typeof useCompressionEngine>;

/** Timer + live metrics + tappable mannequin, shared by individual practice and classroom rooms. */
export function PracticePanel({ engine, rhythm, durationSec }: { engine: Engine; rhythm: number; durationSec?: number }) {
  const { t } = useI18n();
  const { metrics, last, currentRate, elapsedSec, status, compressions } = engine;
  const remaining = durationSec ? Math.max(0, durationSec - elapsedSec) : null;
  const rateTone: Tone = currentRate === 0 ? "muted" : isRateOk(currentRate, rhythm) ? "success" : currentRate > rhythm ? "warning" : "info";
  const depthOk = last ? isDepthOk(last.depth) : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-3xl border border-border bg-card px-4 py-3 shadow-card">
        <div className="flex items-center gap-2.5">
          <span
            className={cn("size-3 rounded-full bg-danger", status === "running" && "animate-beat")}
            style={status === "running" ? { animationDuration: `${60 / rhythm}s` } : undefined}
            aria-hidden
          />
          <span className="text-xs font-bold text-muted-foreground">
            <Target className="mr-1 inline size-3.5" />
            {t("m.target", { rhythm })} {t("common.cpm")}
          </span>
        </div>
        <span className="font-mono text-3xl font-bold tabular-nums" aria-label={t("prac.time")}>
          {formatDuration(remaining ?? elapsedSec)}
        </span>
      </div>

      <div className="grid grid-cols-4 gap-2">
        <StatCard label={t("prac.rate")} value={currentRate || "—"} icon={Gauge} tone={rateTone} />
        <StatCard label={t("prac.depth")} value={last ? last.depth.toFixed(1) : "—"} {...(last ? { unit: "cm" } : {})} icon={Ruler} tone={depthOk == null ? "muted" : depthOk ? "success" : "danger"} />
        <StatCard label={t("prac.count")} value={metrics.count} icon={Hash} tone="info" />
        <StatCard label={t("m.score")} value={metrics.score} icon={Activity} tone="primary" />
      </div>

      <Mannequin pulse={compressions.length} depthOk={depthOk} handOk={last?.handOk ?? true} onPress={engine.compress} disabled={status !== "running"} className="pb-6" />
      <p className="text-center text-[11px] text-muted-foreground">{t("prac.simNote")}</p>
    </div>
  );
}
