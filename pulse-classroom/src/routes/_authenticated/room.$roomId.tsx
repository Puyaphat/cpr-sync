import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Clock, Hourglass, LogOut, Pause, Trophy, Users } from "lucide-react";
import { toast } from "sonner";
import { AppFrame, ScreenBody, ScreenHeader } from "@/components/cpr/shell";
import { PracticePanel } from "@/components/cpr/practice-panel";
import { Card, Initials, Pill, ScoreRing, StatCard } from "@/components/cpr/widgets";
import { Button } from "@/components/ui/button";
import { useCompressionEngine } from "@/hooks/use-compression-engine";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-store";
import { useRoom } from "@/lib/classroom";
import { computeMetrics, grade, rankStudents, type Compression, type PracticeSession, type SessionMetrics } from "@/lib/cpr";
import { useI18n, type TKey } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/room/$roomId")({
  head: () => ({ meta: [{ title: "Classroom — CPR Sync" }] }),
  component: TraineeRoom,
});

function formatRoomDuration(sec: number): string {
  if (sec === 30) return "30 วินาที — ทดลองระบบ";
  if (sec === 60) return "1 นาที — ฝึกระยะสั้น";
  if (sec === 120) return "2 นาที — ฝึกมาตรฐาน";
  return sec < 60 ? `${sec} วินาที` : `${Math.round(sec / 60)} นาที`;
}

function TraineeRoom() {
  const { roomId } = Route.useParams();
  const { room, members, loading, error } = useRoom(roomId);
  const { user, prefs, saveSession } = useApp();
  const { t } = useI18n();
  const navigate = useNavigate();

  const [countdown, setCountdown] = useState<number | null>(null);
  const [result, setResult] = useState<PracticeSession | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const startedRef = useRef(false);
  const savedRef = useRef(false);
  const statusRef = useRef(room?.status);
  statusRef.current = room?.status;

  const pushStats = useCallback(
    async (m: SessionMetrics, rate: number, status: "live" | "done") => {
      if (!room || !user) return;
      await supabase
        .from("classroom_members")
        .update({
          status,
          compressions: m.count,
          rate,
          depth: m.avgDepth,
          correct_pct: m.correctPct,
          score: m.score,
          updated_at: new Date().toISOString(),
        })
        .eq("classroom_id", room.id)
        .eq("user_id", user.id);
    },
    [room, user],
  );

  const onFinish = async (comps: Compression[], elapsed: number) => {
    if (savedRef.current || !room || !user) return;
    savedRef.current = true;
    const m = computeMetrics(comps, room.rhythm);
    await pushStats(m, m.avgRate, "done");
    try {
      const saved = await saveSession({
        ...m,
        mode: "classroom",
        rhythm: room.rhythm,
        durationSec: elapsed,
        classroomId: room.id,
        series: comps.map((c) => ({ i: c.i, rate: c.rate, depth: c.depth })),
      });
      setResult(saved);
    } catch {
      setSaveFailed(true);
      toast.error(t("room.saveFailed"));
    }
  };

  const engine = useCompressionEngine({
    rhythm: room?.rhythm ?? prefs.rhythm,
    ...(room ? { durationSec: room.duration_sec } : {}),
    sound: prefs.settings.sound,
    haptics: prefs.settings.haptics,
    onFinish,
  });

  // Follow the instructor: live → (countdown) start, paused → pause, ended → finish.
  const roomStatus = room?.status;
  useEffect(() => {
    if (!roomStatus) return;
    if (roomStatus === "live") {
      if (engine.status === "idle" && !startedRef.current) {
        startedRef.current = true;
        setCountdown(3);
      } else if (engine.status === "paused") engine.start();
    } else if (roomStatus === "paused") {
      if (engine.status === "running") engine.pause();
    } else if (roomStatus === "ended") {
      if (engine.status === "running" || engine.status === "paused") engine.finish();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomStatus, engine.status]);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      setCountdown(null);
      if (statusRef.current === "live") engine.start();
      else startedRef.current = false; // instructor paused during the countdown → retry on resume
      return;
    }
    const id = window.setTimeout(() => setCountdown((c) => (c === null ? null : c - 1)), 1000);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countdown]);

  // Stream live numbers to the instructor's Monitor once per second.
  const latest = useRef({ metrics: engine.metrics, rate: engine.currentRate });
  latest.current = { metrics: engine.metrics, rate: engine.currentRate };
  useEffect(() => {
    if (engine.status !== "running") return;
    const id = window.setInterval(() => void pushStats(latest.current.metrics, latest.current.rate, "live"), 1000);
    return () => window.clearInterval(id);
  }, [engine.status, pushStats]);

  const ranked = useMemo(
    () => rankStudents(members.map((m) => ({ ...m, name: m.display_name, correctPct: m.correct_pct }))),
    [members],
  );
  const myRank = ranked.findIndex((m) => m.user_id === user?.id) + 1;

  const leave = async () => {
    if (!room || !user) return;
    if (engine.status === "running" || engine.status === "paused") {
      if (!window.confirm(t("room.leaveConfirm"))) return;
    }
    await supabase.from("classroom_members").delete().eq("classroom_id", room.id).eq("user_id", user.id);
    navigate({ to: "/home" });
  };

  const header = (
    <ScreenHeader
      title={room?.name ?? t("common.loading")}
      {...(room ? { subtitle: `${room.code} · ${room.instructor_name}` } : {})}
      back={false}
      {...(room?.status === "live"
        ? {
            right: (
              <Pill tone="danger">
                <span className="size-1.5 animate-pulse rounded-full bg-danger" /> {t("room.live")}
              </Pill>
            ),
          }
        : {})}
    />
  );

  if (loading || error || !room) {
    return (
      <AppFrame>
        {header}
        <ScreenBody>
          <p className="py-16 text-center text-sm text-muted-foreground">{error ? t("common.notFound") : t("common.loading")}</p>
          {error && (
            <Button asChild variant="outline">
              <Link to="/home">{t("common.goHome")}</Link>
            </Button>
          )}
        </ScreenBody>
      </AppFrame>
    );
  }

  const finished = engine.status === "finished";
  const active = engine.status === "running" || engine.status === "paused";

  return (
    <AppFrame>
      {header}
      <ScreenBody className="pb-8">
        {/* Waiting room */}
        {!finished && !active && countdown === null && room.status !== "ended" && (
          <Card className="mt-4 flex flex-col items-center gap-3 py-10 text-center">
            <span className="grid size-16 animate-beat place-items-center rounded-full bg-primary-soft text-accent-foreground">
              <Hourglass className="size-8" />
            </span>
            <h2 className="text-xl font-extrabold">{t("room.waitTitle")}</h2>
            <p className="text-sm text-muted-foreground">{t("room.waitText", { name: room.name })}</p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Pill tone="info">
                <Users className="size-3" /> {t("room.inRoom", { n: members.length })}
              </Pill>
              <Pill tone="info">
                <Clock className="size-3" /> {formatRoomDuration(room.duration_sec)}
              </Pill>
            </div>
            <div className="mt-2 flex max-w-xs flex-wrap justify-center gap-1.5">
              {members.slice(0, 12).map((m) => (
                <span key={m.id} className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold">
                  {m.display_name}
                </span>
              ))}
            </div>
          </Card>
        )}

        {/* Countdown */}
        {countdown !== null && (
          <div className="grid flex-1 place-items-center py-20" aria-live="assertive">
            <div className="text-center">
              <p className="text-sm font-bold text-muted-foreground">{t("room.getReady")}</p>
              <div key={countdown} className="animate-compress font-mono text-[9rem] font-black leading-none text-primary">
                {countdown || t("room.go")}
              </div>
            </div>
          </div>
        )}

        {/* Ended without ever playing */}
        {room.status === "ended" && engine.status === "idle" && (
          <Card className="mt-4 py-10 text-center">
            <h2 className="text-lg font-bold">{t("room.ended")}</h2>
          </Card>
        )}

        {/* Practice */}
        {active && (
          <>
            {engine.status === "paused" && (
              <Card className="flex items-center gap-3 border-warning/40 bg-warning-soft">
                <Pause className="size-5 text-warning" />
                <div>
                  <div className="text-sm font-bold">{t("room.paused")}</div>
                  <div className="text-xs text-muted-foreground">{t("room.pausedText")}</div>
                </div>
              </Card>
            )}
            <PracticePanel engine={engine} rhythm={room.rhythm} durationSec={room.duration_sec} />
          </>
        )}

        {/* Result */}
        {finished && (
          <>
            <Card className="flex flex-col items-center gap-2 py-6 text-center">
              <h2 className="text-lg font-extrabold">{t("room.finished")}</h2>
              <ScoreRing score={engine.metrics.score} />
              <Pill tone={grade(engine.metrics.score).tone}>{t(`grade.${grade(engine.metrics.score).label}` as TKey)}</Pill>
            </Card>
            <div className="grid grid-cols-2 gap-3">
              <StatCard label={t("room.yourRank")} value={myRank || "—"} unit={t("room.of", { n: ranked.length })} icon={Trophy} tone="warning" />
              <StatCard label={t("m.accuracy")} value={engine.metrics.correctPct} unit="%" tone="success" />
            </div>
            {!result && !saveFailed && <p className="text-center text-sm text-muted-foreground">{t("room.saving")}</p>}
            {result && (
              <Button asChild size="xl">
                <Link to="/summary" search={{ id: result.id }}>
                  {t("room.viewSummary")}
                </Link>
              </Button>
            )}
            <Card className="space-y-2">
              {ranked.slice(0, 5).map((m, i) => (
                <div key={m.id} className="flex items-center gap-3">
                  <span className="w-5 text-center font-mono text-sm font-bold text-muted-foreground">{i + 1}</span>
                  <Initials name={m.display_name} className="size-8 text-xs" />
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{m.display_name}</span>
                  <span className="font-mono text-sm font-bold">{m.score}</span>
                </div>
              ))}
            </Card>
          </>
        )}

        <Button variant="ghost" onClick={leave} className="mt-auto text-muted-foreground">
          <LogOut /> {t("room.leave")}
        </Button>
      </ScreenBody>
    </AppFrame>
  );
}