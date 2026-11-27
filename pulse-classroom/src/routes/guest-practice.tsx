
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
import { computeMetrics, type Compression, type PracticeSession } from "@/lib/cpr";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/guest-practice")({
  component: GuestPractice,
});

function GuestPractice() {
  const {
    prefs,
    setRhythm,
    setSettings,
    setGuestSession,
  } = useApp();

  const { t } = useI18n();
  const navigate = useNavigate();

  const onFinish = (comps: Compression[], elapsed: number) => {
    if (comps.length < 5) {
      toast.info(t("prac.tooFew"));
      engine.reset();
      return;
    }

    const m = computeMetrics(comps, prefs.rhythm);

    const result: PracticeSession = {
      id: `guest-${Date.now()}`,
      date: new Date().toISOString(),
      mode: "individual",
      rhythm: prefs.rhythm,
      durationSec: elapsed,
      classroomId: null,
      traineeName: "Guest",
      ...m,
      series: comps.map((c) => ({
        i: c.i,
        rate: c.rate,
        depth: c.depth,
      })),
    };

    setGuestSession(result);
    toast.success(t("guest.practiceCompleted"));
    navigate({ to: "/guest-summary" });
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
      title={t("guest.practiceTitle")}
      subtitle={t("prac.subtitle", { rhythm: prefs.rhythm })}
      back={false}
    >
      {status === "idle" && (
        <Card className="space-y-3">
          <div className="text-sm font-bold">
            {t("prac.rhythm")}
          </div>

          <RhythmPicker
            value={prefs.rhythm}
            onChange={setRhythm}
          />

          <label className="flex items-center justify-between text-sm font-medium">
            {t("prac.metronome")}
            <Switch
              checked={prefs.settings.sound}
              onCheckedChange={(v) => setSettings({ sound: v })}
            />
          </label>

          <label className="flex items-center justify-between text-sm font-medium">
            {t("prac.demo")}
            <Switch
              checked={prefs.settings.autoDemo}
              onCheckedChange={(v) => setSettings({ autoDemo: v })}
            />
          </label>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3">
        {status === "running" ? (
          <Button
            size="xl"
            variant="outline"
            onClick={engine.pause}
          >
            <Pause /> {t("prac.pause")}
          </Button>
        ) : (
          <Button
            size="xl"
            onClick={engine.start}
            className={status === "idle" ? "col-span-2" : undefined}
          >
            <Play />
            {status === "paused"
              ? t("prac.resume")
              : t("prac.start")}
          </Button>
        )}

        {(status === "running" || status === "paused") && (
          <Button
            size="xl"
            variant="success"
            onClick={engine.finish}
          >
            <Save /> {t("prac.finish")}
          </Button>
        )}

        {status === "paused" && (
          <Button
            size="lg"
            variant="ghost"
            className="col-span-2"
            onClick={engine.reset}
          >
            <RotateCcw /> {t("prac.reset")}
          </Button>
        )}
      </div>

      <PracticePanel
        engine={engine}
        rhythm={prefs.rhythm}
      />
    </Screen>
  );
}