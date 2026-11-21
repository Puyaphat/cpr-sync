import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Download } from "lucide-react";
import { InstructorOnly, Screen } from "@/components/cpr/shell";
import { ClassRateChart, ClassScoreChart, type StudentBar } from "@/components/cpr/charts";
import { Card, EmptyState, Initials, Pill, SectionTitle, StatCard } from "@/components/cpr/widgets";
import { Button } from "@/components/ui/button";
import { grade, needsImprovement, rankStudents } from "@/lib/cpr";
import { useI18n, type TKey } from "@/lib/i18n";
import { classSessionsQuery, myRoomsQuery, type ClassSession } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/assessment")({
  head: () => ({ meta: [{ title: "Assessment — CPR Sync" }] }),
  component: () => (
    <Screen title="" back={false}>
      <InstructorOnly>
        <Assessment />
      </InstructorOnly>
    </Screen>
  ),
});

function Assessment() {
  const { t } = useI18n();
  const rooms = useQuery(myRoomsQuery());
  const sessions = useQuery(classSessionsQuery());
  const [roomId, setRoomId] = useState<string>("all");

  const room = rooms.data?.find((r) => r.id === roomId);

  // Best session per trainee within the selected room(s).
  const rows = useMemo(() => {
    const best = new Map<string, ClassSession>();
    for (const s of sessions.data ?? []) {
      if (roomId !== "all" && s.classroomId !== roomId) continue;
      const key = `${s.userId}:${s.classroomId}`;
      const cur = best.get(key);
      if (!cur || s.score > cur.score) best.set(key, s);
    }
    return rankStudents([...best.values()].map((s) => ({ ...s, name: s.traineeName || "—" })));
  }, [sessions.data, roomId]);

  const bars: StudentBar[] = rows.map((r) => ({ name: r.name, score: r.score, rate: r.avgRate, depth: r.avgDepth }));
  const average = rows.length ? Math.round(rows.reduce((a, r) => a + r.score, 0) / rows.length) : 0;
  const needHelp = rows.filter((r) => needsImprovement(r.score)).length;

  const exportCsv = () => {
    const head = ["rank", "name", "score", "avg_rate", "avg_depth", "rate_acc", "depth_acc", "hand_acc", "recoil_acc", "correct_pct", "consistency"];
    const lines = rows.map((r, i) => [i + 1, `"${r.name.replace(/"/g, '""')}"`, r.score, r.avgRate, r.avgDepth, r.rateAcc, r.depthAcc, r.handAcc, r.recoilAcc, r.correctPct, r.consistency].join(","));
    const blob = new Blob(["﻿" + [head.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `cpr-assessment-${room?.code ?? "all"}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <div>
        <h2 className="text-2xl font-extrabold">{t("as.title")}</h2>
        <p className="text-sm text-muted-foreground">{t("as.subtitle")}</p>
      </div>

      <label className="block">
        <span className="mb-1.5 block text-xs font-bold">{t("as.room")}</span>
        <select value={roomId} onChange={(e) => setRoomId(e.target.value)} className="h-11 w-full rounded-full border border-input bg-card px-4 text-sm font-semibold">
          <option value="all">{t("as.allRooms")}</option>
          {rooms.data?.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} · {r.code}
            </option>
          ))}
        </select>
      </label>

      {sessions.isLoading ? (
        <p className="py-10 text-center text-sm text-muted-foreground">{t("common.loading")}</p>
      ) : rows.length === 0 ? (
        <EmptyState icon={BarChart3} title={t("as.empty")} text={t("as.emptyText")} />
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2">
            <StatCard label={t("as.avgScore")} value={average} tone="info" />
            <StatCard label={t("as.participants")} value={rows.length} />
            <StatCard label={t("as.needHelp")} value={needHelp} tone={needHelp ? "danger" : "success"} />
          </div>
          <Card>
            <SectionTitle title={t("as.scoreChart")} />
            <ClassScoreChart students={bars} />
          </Card>
          <Card>
            <SectionTitle title={t("as.rateChart")} />
            <ClassRateChart students={bars} rhythm={room?.rhythm ?? 110} />
          </Card>
          <Card className="space-y-2">
            <SectionTitle
              title={t("as.ranking")}
              action={
                <Button size="sm" variant="soft" onClick={exportCsv}>
                  <Download /> {t("as.export")}
                </Button>
              }
            />
            <p className="text-xs text-muted-foreground">{t("as.bestOf")}</p>
            {rows.map((r, i) => {
              const g = grade(r.score);
              return (
                <div key={r.id} className="flex items-center gap-3 border-t border-border pt-2.5">
                  <span className="w-5 text-center font-mono text-sm font-bold text-muted-foreground">{i + 1}</span>
                  <Initials name={r.name} className="size-9 text-xs" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold">{r.name}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {r.avgRate} {t("common.cpm")} · {r.avgDepth.toFixed(1)} cm · {r.correctPct}%
                    </div>
                  </div>
                  <Pill tone={g.tone}>{t(`grade.${g.label}` as TKey)}</Pill>
                  <span className="w-9 text-right font-mono text-lg font-bold">{r.score}</span>
                </div>
              );
            })}
          </Card>
        </>
      )}
    </>
  );
}
