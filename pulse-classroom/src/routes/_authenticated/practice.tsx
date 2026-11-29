import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Pause, Play, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import { Screen } from "@/components/cpr/shell";
import { PracticePanel } from "@/components/cpr/practice-panel";
import { Card, RhythmPicker } from "@/components/cpr/widgets";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useCompressionEngine } from "@/hooks/use-compression-engine";
import { useApp } from "@/lib/app-store";
import { computeMetrics, type Compression } from "@/lib/cpr";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/practice")({
  head: () => ({ meta: [{ title: "Practice — CPR Sync" }] }),
  component: Practice,
});

const DURATION_OPTIONS = [
  { sec: 30, label: "30 วินาที", desc: "ทดลองระบบ" },
  { sec: 60, label: "1 นาที", desc: "ฝึกระยะสั้น" },
  { sec: 120, label: "2 นาที", desc: "ฝึกมาตรฐาน" },
] as const;

function Practice() {
  const { prefs, setRhythm, setSettings, saveSession } = useApp();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [duration, setDuration] = useState(120);

  const onFinish = async (comps: Compression[], elapsed: number) => {
    if (comps.length < 5) {
      toast.info(t("prac.tooFew"));
      engine.reset();
      return;
    }
    try {
      const m = computeMetrics(comps, prefs.rhythm);
      const saved = await saveSession({
        ...m,
        mode: "individual",
        rhythm: prefs.rhythm,
        durationSec: elapsed,
        series: comps.map((c) => ({ i: c.i, rate: c.rate, depth: c.depth })),
      });
      toast.success(t("prac.saved"));
      navigate({ to: "/summary", search: { id: saved.id } });
    } catch {
      toast.error(t("prac.saveFailed"));
    }
  };

  const engine = useCompressionEngine({
    rhythm: prefs.rhythm,
    durationSec: duration,
    sound: prefs.settings.sound,
    haptics: prefs.settings.haptics,
    onFinish,
  });
  const { status } = engine;

  return (
    <Screen
      title={t("prac.title")}
      subtitle={t("prac.subtitle", { rhythm: prefs.rhythm })}
      back={false}
      nav={status === "idle"}
      bodyClassName="landscape:gap-2 landscape:px-3 landscape:pt-2 landscape:pb-20 landscape:min-h-0 landscape:overflow-y-auto"
    >
      {status === "idle" && (
        <Card className="space-y-3">
          <div className="text-sm font-bold">{t("prac.rhythm")}</div>
          <RhythmPicker value={prefs.rhythm} onChange={setRhythm} />

          <div className="space-y-2 pt-1">
            <div className="text-sm font-bold">{t("create.duration")}</div>
            <div className="grid grid-cols-3 gap-2">
              {DURATION_OPTIONS.map((item) => (
                <button
                  key={item.sec}
                  type="button"
                  onClick={() => setDuration(item.sec)}
                  aria-pressed={duration === item.sec}
                  className={cn(
                    "flex flex-col items-center justify-center rounded-2xl border-2 px-2 py-2.5 text-center transition",
                    duration === item.sec
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card hover:border-primary/40",
                  )}
                >
                  <span className="text-xs font-extrabold sm:text-sm">{item.label}</span>
                  <span
                    className={cn(
                      "mt-0.5 text-[11px]",
                      duration === item.sec ? "text-primary-foreground/85" : "text-muted-foreground",
                    )}
                  >
                    {item.desc}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between text-sm font-medium">
            {t("prac.metronome")}
            <Switch checked={prefs.settings.sound} onCheckedChange={(v) => setSettings({ sound: v })} />
          </label>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3">
        {status === "running" ? (
          <Button size="xl" variant="outline" onClick={engine.pause}>
            <Pause /> {t("prac.pause")}
          </Button>
        ) : (
          <Button size="xl" onClick={engine.start} className={status === "idle" ? "col-span-2" : undefined}>
            <Play /> {status === "paused" ? t("prac.resume") : t("prac.start")}
          </Button>
        )}
        {(status === "running" || status === "paused") && (
          <Button size="xl" variant="success" onClick={engine.finish}>
            <Save /> {t("prac.finish")}
          </Button>
        )}
        {status === "paused" && (
          <Button size="lg" variant="ghost" className="col-span-2" onClick={engine.reset}>
            <RotateCcw /> {t("prac.reset")}
          </Button>
        )}
      </div>

      <PracticePanel engine={engine} rhythm={prefs.rhythm} />

    </Screen>
  );
}