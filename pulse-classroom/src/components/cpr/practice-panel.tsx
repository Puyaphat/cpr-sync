import { Activity, Gauge, Hash, Ruler, Target } from "lucide-react";
import type { useCompressionEngine } from "@/hooks/use-compression-engine";
import { formatDuration, isDepthOk, isRateOk } from "@/lib/cpr";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Mannequin } from "./mannequin";
import { StatCard, type Tone } from "./widgets";

type Engine = ReturnType<typeof useCompressionEngine>;

export function PracticePanel({
  engine,
  rhythm,
  durationSec,
}: {
  engine: Engine;
  rhythm: number;
  durationSec?: number;
}) {
  const { t } = useI18n();
  const { metrics, last, currentRate, elapsedSec, status, compressions, countdown } = engine;

  const remaining = durationSec
    ? Math.max(0, durationSec - elapsedSec)
    : null;

  const rateTone: Tone =
    currentRate === 0
      ? "muted"
      : isRateOk(currentRate, rhythm)
        ? "success"
        : currentRate > rhythm
          ? "warning"
          : "info";

  const depthOk = last ? isDepthOk(last.depth) : null;

  return (
    <div className="relative grid grid-cols-1 gap-3 landscape:grid-cols-[0.9fr_1.1fr] landscape:items-center landscape:gap-4">
      {countdown !== null && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background/85 backdrop-blur-sm"
          aria-live="assertive"
        >
          <p className="mb-2 text-sm font-bold tracking-wide text-muted-foreground">
            {t("room.getReady")}
          </p>
          <div
            key={countdown}
            className="animate-compress font-mono text-[8rem] font-black leading-none text-primary sm:text-[10rem]"
          >
            {countdown}
          </div>
          <p className="mt-4 text-xs font-medium text-muted-foreground">
            {t("prac.subtitle", { rhythm })}
          </p>
        </div>
      )}

      {/* LEFT: TIMER AND PERFORMANCE */}
      <div className="min-w-0 space-y-3 landscape:space-y-2">

        {/* TIMER */}
        <div className="flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3 shadow-card landscape:py-2">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "size-2.5 rounded-full bg-danger",
                status === "running" && "animate-beat",
              )}
              style={
                status === "running"
                  ? { animationDuration: (60 / rhythm) + "s" }
                  : undefined
              }
              aria-hidden
            />

            <span className="text-xs font-bold text-muted-foreground">
              <Target className="mr-1 inline size-3.5" />
              {t("m.target", { rhythm })} {t("common.cpm")}
            </span>
          </div>

          <span className="font-mono text-2xl font-bold tabular-nums">
            {formatDuration(remaining ?? elapsedSec)}
          </span>
        </div>

        {/* PERFORMANCE CARDS */}
        <div className="grid grid-cols-2 gap-2 landscape:gap-2">
          <StatCard
            label={t("prac.rate")}
            value={currentRate || "—"}
            icon={Gauge}
            tone={rateTone}
          />

          <StatCard
            label={t("prac.depth")}
            value={last ? last.depth.toFixed(1) : "—"}
            {...(last ? { unit: "cm" } : {})}
            icon={Ruler}
            tone={
              depthOk == null
                ? "muted"
                : depthOk
                  ? "success"
                  : "danger"
            }
          />

          <StatCard
            label={t("prac.count")}
            value={metrics.count}
            icon={Hash}
            tone="info"
          />

          <StatCard
            label={t("m.score")}
            value={metrics.score}
            icon={Activity}
            tone="primary"
          />
        </div>
      </div>

      {/* RIGHT: CPR MANNEQUIN */}
      <div className="flex min-w-0 items-center justify-center overflow-hidden landscape:min-h-0">
        <Mannequin
          pulse={compressions.length}
          depthOk={depthOk}
          handOk={last?.handOk ?? true}
          onPress={engine.compress}
          disabled={status !== "running"}
          className="w-full max-w-[260px] pb-4 landscape:!w-[270px] landscape:!max-w-none landscape:pb-0"
        />
      </div>

      {/* MOBILE NOTE */}
      <p className="text-center text-[11px] text-muted-foreground landscape:hidden">
        {t("prac.simNote")}
      </p>
    </div>
  );
}