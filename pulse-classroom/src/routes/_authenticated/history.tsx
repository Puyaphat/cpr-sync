import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, History as HistoryIcon } from "lucide-react";
import { Screen } from "@/components/cpr/shell";
import { ProgressChart } from "@/components/cpr/charts";
import { Card, EmptyState, Pill, SectionTitle } from "@/components/cpr/widgets";
import { Button } from "@/components/ui/button";
import { useApp } from "@/lib/app-store";
import { formatDuration, grade } from "@/lib/cpr";
import { useI18n, type TKey } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/history")({
  head: () => ({ meta: [{ title: "History — CPR Sync" }] }),
  component: History,
});

function History() {
  const { sessions } = useApp();
  const { t, lang } = useI18n();

  return (
    <Screen title={t("hist.title")} subtitle={`${sessions.length} ${t("common.sessions")}`} back={false}>
      {sessions.length === 0 ? (
        <EmptyState
          icon={HistoryIcon}
          title={t("hist.empty")}
          text={t("hist.emptyText")}
          action={
            <Button asChild>
              <Link to="/practice">{t("hist.start")}</Link>
            </Button>
          }
        />
      ) : (
        <>
          {sessions.length > 1 && (
            <Card>
              <SectionTitle title={t("hist.progress")} />
              <ProgressChart sessions={sessions} />
            </Card>
          )}
          <div className="space-y-2.5">
            {sessions.map((s) => {
              const g = grade(s.score);
              return (
                <Link key={s.id} to="/summary" search={{ id: s.id }} className="flex items-center gap-3 rounded-3xl border border-border bg-card p-3.5 shadow-card">
                  <div className="grid size-14 place-items-center rounded-2xl bg-primary-soft font-mono text-xl font-bold text-accent-foreground">{s.score}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-sm font-bold">
                      {s.mode === "classroom" ? t("home.classroom") : t("home.individual")}
                      <Pill tone={g.tone}>{t(`grade.${g.label}` as TKey)}</Pill>
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {new Date(s.date).toLocaleString(lang === "th" ? "th-TH" : "en-GB", { dateStyle: "medium", timeStyle: "short" })} · {s.rhythm} {t("common.cpm")} · {formatDuration(s.durationSec)}
                    </div>
                  </div>
                  <ChevronRight className="size-5 text-muted-foreground" />
                </Link>
              );
            })}
          </div>
        </>
      )}
    </Screen>
  );
}
