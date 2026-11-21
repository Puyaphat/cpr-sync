import { createFileRoute, Link } from "@tanstack/react-router";
import { Activity, ArrowRight, BarChart3, ChevronRight, HeartPulse, History, KeyRound, Plus, Radio, Users } from "lucide-react";
import { Screen } from "@/components/cpr/shell";
import { Card, Pill, SectionTitle, StatCard } from "@/components/cpr/widgets";
import { useApp } from "@/lib/app-store";
import { formatDuration, grade } from "@/lib/cpr";
import { cn } from "@/lib/utils";
import { useI18n, type TKey } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({ meta: [{ title: "Home — CPR Sync" }, { name: "description", content: "Your CPR Sync home dashboard." }] }),
  component: Home,
});

function Home() {
  const { user, sessions, prefs } = useApp();
  const { t } = useI18n();
  const isInstructor = user?.role === "instructor";
  const last = sessions[0];
  const avg = sessions.length ? Math.round(sessions.reduce((a, s) => a + s.score, 0) / sessions.length) : 0;
  const best = sessions.reduce((m, s) => Math.max(m, s.score), 0);

  const actions = isInstructor
    ? [
        { to: "/create-room", label: t("home.createRoom"), desc: t("home.createRoomDesc"), icon: Plus, tone: "bg-primary text-primary-foreground" },
        { to: "/instructor", label: t("home.myRooms"), desc: t("home.myRoomsDesc"), icon: Radio, tone: "bg-info-soft text-info" },
        { to: "/assessment", label: t("home.assessment"), desc: t("home.assessmentDesc"), icon: BarChart3, tone: "bg-success-soft text-success" },
        { to: "/practice", label: t("home.practice"), desc: t("home.practiceDesc"), icon: HeartPulse, tone: "bg-danger-soft text-danger" },
      ]
    : [
        { to: "/practice", label: t("home.individual"), desc: t("home.rhythmDesc", { rhythm: prefs.rhythm }), icon: HeartPulse, tone: "bg-primary text-primary-foreground" },
        { to: "/join", label: t("home.join"), desc: t("home.joinDesc"), icon: KeyRound, tone: "bg-info-soft text-info" },
        { to: "/trainee", label: t("home.myDashboard"), desc: t("home.myDashboardDesc"), icon: Activity, tone: "bg-success-soft text-success" },
        { to: "/history", label: t("home.history"), desc: t("home.historyDesc", { n: sessions.length }), icon: History, tone: "bg-warning-soft text-warning" },
      ];

  return (
    <Screen title={t("home.hi", { name: user?.name.split(" ")[0] ?? "" })} subtitle={isInstructor ? t("home.instructor") : t("home.trainee")} back={false}>
      <div className="relative overflow-hidden rounded-3xl bg-gradient-hero p-5 text-navy-foreground shadow-elevated">
        <Pill tone="info" className="bg-navy-foreground/10 text-navy-foreground">
          {isInstructor ? <Users className="size-3" /> : <HeartPulse className="size-3" />}
          {isInstructor ? t("home.instructor") : t("home.trainee")} · {user?.institution || "CPR Sync"}
        </Pill>
        <h2 className="mt-3 text-2xl font-extrabold leading-tight">
          {isInstructor ? t("home.heroInstructor") : t("home.heroTrainee")}
        </h2>
        <p className="mt-1 text-sm text-navy-foreground/75">
          {isInstructor ? t("home.heroInstructorSub") : t("home.heroTraineeSub")}
        </p>
        <Link
          to={isInstructor ? "/create-room" : "/practice"}
          className="mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-navy-foreground px-5 text-sm font-bold text-navy"
        >
          {isInstructor ? t("home.createRoomCta") : t("home.startPractice")} <ArrowRight className="size-4" />
        </Link>
        <HeartPulse className="absolute -right-6 -top-6 size-36 text-navy-foreground/5" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        {actions.map((a) => (
          <Link key={a.to} to={a.to} className="rounded-3xl border border-border bg-card p-4 shadow-card transition hover:-translate-y-0.5">
            <span className={cn("grid size-10 place-items-center rounded-2xl", a.tone)}>
              <a.icon className="size-5" />
            </span>
            <div className="mt-3 text-sm font-bold">{a.label}</div>
            <div className="text-xs text-muted-foreground">{a.desc}</div>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <StatCard label={t("home.sessions")} value={sessions.length} />
        <StatCard label={t("home.avgScore")} value={avg} tone="info" />
        <StatCard label={t("home.best")} value={best} tone="success" />
      </div>

      <Card>
        <SectionTitle
          title={t("home.lastPractice")}
          action={
            last && (
              <Link to="/summary" search={{ id: last.id }} className="text-xs font-bold text-primary">
                {t("common.details")}
              </Link>
            )
          }
        />
        {last ? (
          <Link to="/summary" search={{ id: last.id }} className="mt-3 flex items-center gap-3">
            <div className="grid size-14 place-items-center rounded-2xl bg-primary-soft font-mono text-xl font-bold text-accent-foreground">{last.score}</div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold">
                {last.mode === "classroom" ? t("home.classroom") : t("home.individual")} · {last.rhythm} {t("common.cpm")}
              </div>
              <div className="text-xs text-muted-foreground">
                {t("home.compressions", { n: last.count })} · {formatDuration(last.durationSec)} · {t(`grade.${grade(last.score).label}` as TKey)}
              </div>
            </div>
            <ChevronRight className="size-5 text-muted-foreground" />
          </Link>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">{t("home.noPractice")}</p>
        )}
      </Card>

      {!isInstructor && (
        <Link to="/trainee" className="flex items-center justify-between rounded-3xl border border-border bg-card p-4 text-sm font-bold shadow-card">
          {t("home.openTrainee")} <ChevronRight className="size-4" />
        </Link>
      )}
      {isInstructor && (
        <Link to="/instructor" className="flex items-center justify-between rounded-3xl border border-border bg-card p-4 text-sm font-bold shadow-card">
          {t("home.openInstructor")} <ChevronRight className="size-4" />
        </Link>
      )}
    </Screen>
  );
}
