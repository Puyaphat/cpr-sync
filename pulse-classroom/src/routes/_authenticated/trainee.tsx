import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, HeartPulse } from "lucide-react";
import { Screen } from "@/components/cpr/shell";
import { ProgressChart } from "@/components/cpr/charts";
import { Card, EmptyState, ProgressRow, SectionTitle, StatCard } from "@/components/cpr/widgets";
import { Button } from "@/components/ui/button";
import { useApp } from "@/lib/app-store";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/trainee")({
  head: () => ({ meta: [{ title: "My dashboard — CPR Sync" }] }),
  component: TraineeDashboard,
});

const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);

function TraineeDashboard() {
  const { sessions } = useApp();
  const { t } = useI18n();

  if (sessions.length === 0) {
    return (
      <Screen title={t("trainee.title")} back={false}>
        <EmptyState
          icon={HeartPulse}
          title={t("hist.empty")}
          text={t("hist.emptyText")}
          action={
            <Button asChild>
              <Link to="/practice">{t("hist.start")}</Link>
            </Button>
          }
        />
      </Screen>
    );
  }

  return (
    <Screen title={t("trainee.title")} back={false}>
      <div className="grid grid-cols-3 gap-2">
        <StatCard label={t("home.sessions")} value={sessions.length} />
        <StatCard label={t("home.avgScore")} value={avg(sessions.map((s) => s.score))} tone="info" />
        <StatCard label={t("home.best")} value={Math.max(...sessions.map((s) => s.score))} tone="success" />
      </div>
      <Card>
        <SectionTitle title={t("trainee.progress")} />
        <ProgressChart sessions={sessions} />
      </Card>
      <Card className="space-y-3">
        <SectionTitle title={t("trainee.skills")} />
        <ProgressRow label={t("m.rateAcc")} value={avg(sessions.map((s) => s.rateAcc))} />
        <ProgressRow label={t("m.depthAcc")} value={avg(sessions.map((s) => s.depthAcc))} />
        <ProgressRow label={t("m.hands")} value={avg(sessions.map((s) => s.handAcc))} />
        <ProgressRow label={t("m.recoil")} value={avg(sessions.map((s) => s.recoilAcc))} />
        <ProgressRow label={t("m.consistency")} value={avg(sessions.map((s) => s.consistency))} />
      </Card>
      <Link to="/history" className="flex items-center justify-between rounded-3xl border border-border bg-card p-4 text-sm font-bold shadow-card">
        {t("trainee.recent")} <ChevronRight className="size-4" />
      </Link>
    </Screen>
  );
}
