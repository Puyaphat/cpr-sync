
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Screen } from "@/components/cpr/shell";
import { Card, Pill, ScoreRing, StatCard } from "@/components/cpr/widgets";
import { Button } from "@/components/ui/button";
import { useApp } from "@/lib/app-store";
import { grade, formatDuration } from "@/lib/cpr";

export const Route = createFileRoute("/guest-summary")({
  component: GuestSummary,
});

function GuestSummary() {
  const { guestSession, exitGuest } = useApp();
  const navigate = useNavigate();

  if (!guestSession) {
    return (
      <Screen title="Guest Summary" back={false}>
        <p className="text-center py-10">
          No practice result found.
        </p>
        <Button onClick={() => navigate({ to: "/guest-practice" })}>
          Practice Again
        </Button>
      </Screen>
    );
  }

  const s = guestSession;
  const g = grade(s.score);

  return (
    <Screen title="Practice Result" subtitle="Guest Mode" back={false}>
      <Card className="flex flex-col items-center gap-3 py-6">
        <ScoreRing score={s.score} size={150} />
        <Pill tone={g.tone}>{g.label}</Pill>
        <p className="text-sm text-muted-foreground">
          {s.rhythm} CPM · {formatDuration(s.durationSec)}
        </p>
      </Card>

      <div className="grid grid-cols-3 gap-2">
        <StatCard label="Compressions" value={s.count} tone="info" />
        <StatCard label="Average Rate" value={s.avgRate} tone="primary" />
        <StatCard label="Average Depth" value={s.avgDepth.toFixed(1)} unit="cm" tone="success" />
      </div>

      <Card className="space-y-3">
        <h3 className="font-bold">Performance Breakdown</h3>
        <p>Rate Accuracy: {s.rateAcc}%</p>
        <p>Depth Accuracy: {s.depthAcc}%</p>
        <p>Hand Position: {s.handAcc}%</p>
        <p>Chest Recoil: {s.recoilAcc}%</p>
        <p>Consistency: {s.consistency}%</p>
        <p>Correct Compressions: {s.correctPct}%</p>
      </Card>

      <Button size="xl" onClick={() => navigate({ to: "/guest-practice" })}>
        Practice Again
      </Button>

      <Button
        size="xl"
        variant="outline"
        onClick={() => {
          exitGuest();
          navigate({ to: "/" });
        }}
      >
        Exit Guest Mode
      </Button>
    </Screen>
  );
}