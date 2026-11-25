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

export const Route = createFileRoute("/_authenticated/practice")({
  head: () => ({ meta: [{ title: "Practice — CPR Sync" }] }),
  component: Practice,
});

function Practice() {
  const { prefs, setRhythm, setSettings, saveSession } = useApp();
  const { t } = useI18n();
  const navigate = useNavigate();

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
    autoDemo: prefs.settings.autoDemo,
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
          <label className="flex items-center justify-between text-sm font-medium">
            {t("prac.metronome")}
            <Switch checked={prefs.settings.sound} onCheckedChange={(v) => setSettings({ sound: v })} />
          </label>
          <label className="flex items-center justify-between text-sm font-medium">
            {t("prac.demo")}
            <Switch checked={prefs.settings.autoDemo} onCheckedChange={(v) => setSettings({ autoDemo: v })} />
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
