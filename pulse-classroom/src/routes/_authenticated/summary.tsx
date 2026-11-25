import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, TrendingUp } from "lucide-react";
import { Screen } from "@/components/cpr/shell";
import { ConsistencyChart, DepthChart, RateChart } from "@/components/cpr/charts";
import { Card, Pill, ProgressRow, ScoreRing, SectionTitle, StatCard } from "@/components/cpr/widgets";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { mapSession, useApp } from "@/lib/app-store";
import { formatDuration, grade, type PracticeSession } from "@/lib/cpr";
import { feedbackItems } from "@/lib/feedback-i18n";
import { useI18n, type TKey } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/summary")({
  validateSearch: (s: Record<string, unknown>): { id?: string } => {
    const id = s["id"];
    return typeof id === "string" ? { id } : {};
  },
  head: () => ({ meta: [{ title: "Summary — CPR Sync" }] }),
  component: Summary,
});

function Summary() {
  const { id } = Route.useSearch();
  const { sessions } = useApp();
  const { t } = useI18n();
  const local = sessions.find((s) => s.id === id);

  // Fallback for sessions not in the cached list (e.g. an instructor opening a trainee's result).
  const remote = useQuery({
    enabled: !!id && !local,
    queryKey: ["session", id],
    queryFn: async (): Promise<PracticeSession | null> => {
      const { data } = await supabase.from("cpr_sessions").select("*").eq("id", id!).maybeSingle();
      return data ? mapSession(data) : null;
    },
  });
  const s = local ?? remote.data ?? null;

  if (!s) {
    return (
      <Screen title={t("sum.title")} backTo="/history">
        <p className="py-16 text-center text-sm text-muted-foreground">{remote.isLoading ? t("common.loading") : t("sum.notFound")}</p>
      </Screen>
    );
  }

  const g = grade(s.score);
  const fb = feedbackItems(s, s.rhythm);

  return (
    <Screen title={t("sum.title")} subtitle={new Date(s.date).toLocaleString()} backTo="/history">
      <Card className="flex flex-col items-center gap-3 py-6">
        <ScoreRing score={s.score} size={150} />
        <Pill tone={g.tone}>{t(`grade.${g.label}` as TKey)}</Pill>
        <p className="text-xs text-muted-foreground">
          {s.mode === "classroom" ? t("home.classroom") : t("home.individual")} · {s.rhythm} {t("common.cpm")} · {formatDuration(s.durationSec)}
        </p>
      </Card>

      <div className="grid grid-cols-3 gap-2">
        <StatCard label={t("m.count")} value={s.count} tone="info" />
        <StatCard label={t("m.avgRate")} value={s.avgRate} unit={t("common.cpm")} tone="primary" />
        <StatCard label={t("m.avgDepth")} value={s.avgDepth.toFixed(1)} unit="cm" tone="success" />
      </div>

      <Card className="space-y-3">
        <SectionTitle title={t("sum.breakdown")} />
        <ProgressRow label={t("m.rateAcc")} value={s.rateAcc} />
        <ProgressRow label={t("m.depthAcc")} value={s.depthAcc} />
        <ProgressRow label={t("m.hands")} value={s.handAcc} />
        <ProgressRow label={t("m.recoil")} value={s.recoilAcc} />
        <ProgressRow label={t("m.consistency")} value={s.consistency} />
        <ProgressRow label={t("m.correct")} value={s.correctPct} />
      </Card>

      {s.series.length > 1 && (
        <>
          <Card>
            <SectionTitle title={t("sum.rateChart")} />
            <RateChart series={s.series} rhythm={s.rhythm} />
          </Card>
          <Card>
            <SectionTitle title={t("sum.depthChart")} />
            <DepthChart series={s.series} />
          </Card>
          <Card>
            <SectionTitle title={t("sum.consistencyChart")} />
            <ConsistencyChart series={s.series} rhythm={s.rhythm} />
          </Card>
        </>
      )}

      <Card className="space-y-4">
        {fb.strengths.length > 0 && (
          <div>
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-success">
              <CheckCircle2 className="size-4" /> {t("fb.strengths")}
            </h3>
            <ul className="space-y-1.5 text-sm">
              {fb.strengths.map((f) => (
                <li key={f.key}>• {t(f.key, f.params)}</li>
              ))}
            </ul>
          </div>
        )}
        {fb.improvements.length > 0 && (
          <div>
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-warning">
              <TrendingUp className="size-4" /> {t("fb.improvements")}
            </h3>
            <ul className="space-y-1.5 text-sm">
              {fb.improvements.map((f) => (
                <li key={f.key}>• {t(f.key, f.params)}</li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      <Button asChild size="xl">
        <Link to="/practice">{t("sum.practiceAgain")}</Link>
      </Button>
    </Screen>
  );
}
