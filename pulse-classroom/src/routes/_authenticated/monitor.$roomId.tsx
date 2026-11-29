import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { QRCodeSVG } from "qrcode.react";
import { ArrowLeft, BarChart3, Crown, Maximize2, Pause, Play, Square, Users, X } from "lucide-react";
import { toast } from "sonner";
import { LangToggle, useI18n, type TKey } from "@/lib/i18n";
import { Logo, ThemeToggle } from "@/components/cpr/shell";
import { Button } from "@/components/ui/button";
import { useApp } from "@/lib/app-store";
import { setRoomStatus, useRoom, type Member } from "@/lib/classroom";
import { formatDuration, isRateOk, needsImprovement, rankStudents, RATE_TOLERANCE } from "@/lib/cpr";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/monitor/$roomId")({
  head: () => ({ meta: [{ title: "Live Monitor — CPR Sync" }] }),
  component: Monitor,
});

const ROW_H = 76; // px, includes the gap — rows are absolutely positioned so rank changes animate smoothly
const medal = ["bg-amber-400 text-amber-950", "bg-slate-300 text-slate-900", "bg-orange-400 text-orange-950"];

type RankedMember = Member & { name: string; correctPct: number };

function Monitor() {
  const { roomId } = Route.useParams();
  const { room, members, loading, error } = useRoom(roomId);
  const { user, ready } = useApp();
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [joinUrl, setJoinUrl] = useState("");

  useEffect(() => {
    if (room) setJoinUrl(`${window.location.origin}/join?code=${room.code}`);
  }, [room?.code]); // eslint-disable-line react-hooks/exhaustive-deps

  // Remaining time, counting only while the room is live (pauses stop the clock).
  const [elapsed, setElapsed] = useState(0);
  const seeded = useRef(false);
  useEffect(() => {
    if (!room || seeded.current) return;
    seeded.current = true;
    if (room.status === "live" && room.started_at) setElapsed(Math.max(0, (Date.now() - new Date(room.started_at).getTime()) / 1000));
  }, [room]);
  useEffect(() => {
    if (room?.status === "waiting") setElapsed(0);
    if (room?.status !== "live") return;
    const id = window.setInterval(() => setElapsed((e) => e + 0.5), 500);
    return () => window.clearInterval(id);
  }, [room?.status]);

  const ranked = useMemo(
    () => rankStudents(members.map((m) => ({ ...m, name: m.display_name, correctPct: m.correct_pct }))) as RankedMember[],
    [members],
  );

  if (!ready || loading) return <Shell><p className="py-32 text-center text-xl opacity-70">{t("common.loading")}</p></Shell>;
  if (error || !room) return <Shell><p className="py-32 text-center text-xl opacity-70">{t("common.notFound")}</p></Shell>;
  if (room.instructor_id !== user?.id) return <Shell><p className="py-32 text-center text-xl opacity-70">{t("inst.only")}</p></Shell>;

  const status = room.status;
  const lobby = status === "waiting";
  const allDone = status === "live" && members.length > 0 && members.every((m) => m.status === "done");
  const showPodium = (status === "ended" || allDone) && ranked.length > 0;
  const remaining = Math.max(0, room.duration_sec - elapsed);

  const change = async (next: "live" | "paused" | "ended", opts?: { resume?: boolean }) => {
    if (next === "ended" && !window.confirm(t("mon.endConfirm"))) return;
    setBusy(true);
    try {
      await setRoomStatus(room.id, next, opts);
    } catch {
      toast.error(t("common.errorGeneric"));
    }
    setBusy(false);
  };

  const kick = async (m: Member) => {
    await supabase.from("classroom_members").delete().eq("id", m.id);
  };

  const pill =
    status === "live" ? (
      <span className="inline-flex items-center gap-2 rounded-full bg-danger px-4 py-1.5 text-sm font-extrabold tracking-wider text-white">
        <span className="size-2 animate-pulse rounded-full bg-white" /> {t("mon.live")}
      </span>
    ) : (
      <span className="rounded-full bg-white/15 px-4 py-1.5 text-sm font-extrabold tracking-wider">
        {t(status === "paused" ? "mon.paused" : status === "ended" ? "mon.ended" : "mon.lobby")}
      </span>
    );

  return (
    <Shell
      right={
        <>
          {pill}
          <button
            type="button"
            aria-label={t("mon.fullscreen")}
            onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}
            className="grid size-10 place-items-center rounded-full border border-white/20 bg-white/10 hover:bg-white/20"
          >
            <Maximize2 className="size-[18px]" />
          </button>
        </>
      }
    >
      {lobby ? (
        <section className="grid flex-1 items-center gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <div className="min-w-0 text-center">
            <p className="text-lg font-semibold opacity-80 md:text-2xl">
              {t("mon.joinAt")} <span className="font-mono font-bold">{typeof window !== "undefined" ? window.location.host : ""}/join</span>
            </p>
            <p className="mt-1 text-sm uppercase tracking-[0.3em] opacity-60">{t("mon.roomPin")}</p>
            <div className="mt-2 inline-block max-w-full rounded-[2rem] bg-white px-5 py-4 text-navy shadow-elevated md:px-10 md:py-6" aria-label={`${t("mon.roomPin")} ${room.code}`}>
              <span className="font-mono text-[clamp(2.75rem,11vw,5.5rem)] font-black leading-none tracking-[0.1em] lg:text-[clamp(3.5rem,7vw,7rem)]">{room.code}</span>
            </div>
            <p className="mt-4 text-base opacity-75 md:text-xl">{room.name}</p>
            <p className="text-sm opacity-60">{t("mon.target", { rhythm: room.rhythm, duration: formatDuration(room.duration_sec) })}</p>
            {joinUrl && (
              <div className="mx-auto mt-5 hidden w-fit rounded-2xl bg-white p-3 md:block">
                <QRCodeSVG value={joinUrl} size={140} />
              </div>
            )}
          </div>

          <div className="rounded-[2rem] bg-white/10 p-5 backdrop-blur md:p-7">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-xl font-bold md:text-2xl">
                <Users className="size-6" /> {members.length ? t("mon.joined", { n: members.length }) : t("mon.waiting")}
              </h2>
            </div>
            <div className="flex min-h-32 flex-wrap content-start gap-2.5">
              {members.map((m) => (
                <span key={m.id} className="group inline-flex animate-in fade-in zoom-in items-center gap-1 rounded-full bg-white/90 py-2 pl-5 pr-3 text-lg font-bold text-navy md:text-xl">
                  {m.display_name}
                  <button
                    type="button"
                    onClick={() => kick(m)}
                    aria-label={t("mon.kick")}
                    title={t("mon.kick")}
                    className="grid size-6 place-items-center rounded-full opacity-40 hover:bg-navy/10 hover:opacity-100"
                  >
                    <X className="size-3.5" />
                  </button>
                </span>
              ))}
            </div>
            <Button size="xl" variant="hero" className="mt-6 h-16 w-full text-xl" disabled={busy || members.length === 0} onClick={() => change("live")}>
              <Play className="!size-6" /> {t("mon.start")}
            </Button>
          </div>
        </section>
      ) : (
        <section className="flex flex-1 flex-col">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-3xl font-extrabold md:text-4xl">{t("mon.leaderboard")}</h2>
              <p className="text-sm opacity-70">
                {room.name} · {t("mon.target", { rhythm: room.rhythm, duration: formatDuration(room.duration_sec) })}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="rounded-2xl bg-white/10 px-5 py-2 text-center">
                <div className="text-[10px] font-bold uppercase tracking-[0.25em] opacity-60">{t("mon.roomPin")}</div>
                <div className="font-mono text-2xl font-black tracking-[0.15em]">{room.code}</div>
              </div>
              {status !== "ended" && (
                <div className="font-mono text-5xl font-black tabular-nums md:text-6xl" aria-live="off">
                  {formatDuration(Math.ceil(remaining))}
                </div>
              )}
            </div>
          </div>

          {allDone && (
            <div className="mb-4 rounded-2xl bg-success px-5 py-3 text-center text-lg font-bold text-white">{t("mon.allDone")}</div>
          )}

          {showPodium && <Podium ranked={ranked} />}

          {/* column headings (hidden on phones) */}
          <div className="mb-2 hidden grid-cols-[3.5rem_minmax(0,1fr)_7rem_6rem_9rem_5.5rem] gap-4 px-5 text-xs font-bold uppercase tracking-widest opacity-60 md:grid">
            <span>{t("mon.rank")}</span>
            <span>{t("mon.name")}</span>
            <span className="text-right">{t("m.rate")}</span>
            <span className="text-right">{t("m.depth")}</span>
            <span>{t("m.accuracy")}</span>
            <span className="text-right">{t("m.score")}</span>
          </div>

          {ranked.length === 0 ? (
            <p className="py-20 text-center text-xl opacity-70">{t("mon.noStudents")}</p>
          ) : (
            <div className="relative" style={{ height: ranked.length * ROW_H }}>
              {ranked.map((m, i) => (
                <Row key={m.id} m={m} i={i} rhythm={room.rhythm} />
              ))}
            </div>
          )}
        </section>
      )}

      <footer className="mt-8 flex flex-wrap items-center justify-center gap-3">
        {status === "live" && (
          <Button size="lg" variant="glass" disabled={busy} onClick={() => change("paused")}>
            <Pause /> {t("mon.pause")}
          </Button>
        )}
        {status === "paused" && (
          <Button size="lg" variant="hero" disabled={busy} onClick={() => change("live", { resume: true })}>
            <Play /> {t("mon.resume")}
          </Button>
        )}
        {(status === "live" || status === "paused") && (
          <Button size="lg" variant={allDone ? "success" : "danger"} disabled={busy} onClick={() => change("ended")}>
            <Square /> {t("mon.end")}
          </Button>
        )}
        {status === "ended" && (
          <Button asChild size="lg" variant="hero">
            <Link to="/assessment">
              <BarChart3 /> {t("mon.openAssessment")}
            </Link>
          </Button>
        )}
      </footer>
    </Shell>
  );
}

function Podium({ ranked }: { ranked: RankedMember[] }) {
  const first = ranked[0];
  const second = ranked[1];
  const third = ranked[2];

  // ลำดับการวางคอลัมน์ซ้าย -> กลาง -> ขวา: อันดับ 2 | อันดับ 1 | อันดับ 3
  const slots = [
    second ? { member: second, rank: 2, barClass: "h-28 sm:h-32 bg-slate-300/20 border-slate-300/40", badgeClass: medal[1] } : null,
    first ? { member: first, rank: 1, barClass: "h-36 sm:h-44 bg-amber-400/25 border-amber-300/60", badgeClass: medal[0] } : null,
    third ? { member: third, rank: 3, barClass: "h-24 sm:h-28 bg-orange-400/20 border-orange-300/40", badgeClass: medal[2] } : null,
  ];

  return (
    <div className="mb-8 rounded-[2rem] border border-white/15 bg-white/10 px-4 pt-6 pb-4 backdrop-blur md:px-8">
      <div className="mx-auto grid max-w-3xl grid-cols-3 items-end gap-2 sm:gap-5">
        {slots.map((slot, idx) => {
          if (!slot) {
            return <div key={idx} className="h-24" />;
          }
          const { member, rank, barClass, badgeClass } = slot;
          const isFirst = rank === 1;

          return (
            <div key={member.id} className="flex min-w-0 flex-col items-center text-center">
              {isFirst && <Crown className="mb-1 size-7 text-amber-300 sm:size-8" />}
              <span
                className={cn(
                  "mb-2 grid place-items-center rounded-full font-mono font-black shadow",
                  isFirst ? "size-11 text-xl sm:size-12" : "size-9 text-base sm:size-10",
                  badgeClass,
                )}
              >
                {rank}
              </span>
              <div className="w-full truncate text-sm font-extrabold sm:text-lg md:text-xl">
                {member.name}
              </div>
              <div className="mt-0.5 font-mono text-lg font-black tabular-nums sm:text-2xl">
                {member.score}
              </div>
              <div className="text-[11px] opacity-75 sm:text-xs">
                {member.correct_pct}%
              </div>
              <div
                className={cn(
                  "mt-2.5 flex w-full items-start justify-center rounded-t-2xl border-t-2 pt-2.5 font-mono text-xl font-black opacity-90 sm:text-2xl",
                  barClass,
                )}
              >
                #{rank}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Row({ m, i, rhythm }: { m: RankedMember; i: number; rhythm: number }) {
  const { t } = useI18n();
  const started = m.status !== "waiting" || m.compressions > 0;
  const rateOk = isRateOk(m.rate, rhythm);
  const rateKey: TKey = m.rate > rhythm + RATE_TOLERANCE ? "mon.tooFast" : "mon.tooSlow";
  const weak = started && m.status === "done" && needsImprovement(m.score);
  const dot = m.status === "live" ? "bg-success animate-pulse" : m.status === "done" ? "bg-info" : "bg-white/30";

  return (
    <div
      className="absolute inset-x-0 top-0 transition-transform duration-700 ease-out will-change-transform"
      style={{ transform: `translateY(${i * ROW_H}px)`, height: ROW_H - 8 }}
    >
      <div
        className={cn(
          "grid h-full grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-white/10 px-3 backdrop-blur md:grid-cols-[3.5rem_minmax(0,1fr)_7rem_6rem_9rem_5.5rem] md:gap-4 md:px-5",
          weak && "ring-2 ring-danger/70",
        )}
      >
        <span className={cn("grid size-9 place-items-center rounded-full font-mono text-lg font-black md:size-11 md:text-xl", medal[i] ?? "bg-white/15")}>{i + 1}</span>

        <div className="flex min-w-0 items-center gap-2.5">
          <span className={cn("size-2.5 shrink-0 rounded-full", dot)} title={t(`mon.st.${m.status === "live" ? "live" : m.status === "done" ? "done" : "waiting"}` as TKey)} />
          <span className="truncate text-lg font-bold md:text-2xl">{m.name}</span>
        </div>

        {/* mobile: compact rate + score */}
        <div className="flex items-baseline gap-3 md:hidden">
          <span className={cn("font-mono text-base font-bold", started && m.rate > 0 ? (rateOk ? "text-success" : "text-warning") : "opacity-40")}>{m.rate || "—"}</span>
          <span className="font-mono text-2xl font-black tabular-nums">{m.score}</span>
        </div>

        {/* desktop columns */}
        <div className="hidden text-right md:block">
          <div className={cn("font-mono text-2xl font-bold tabular-nums", m.rate > 0 ? (rateOk ? "text-success" : "text-warning") : "opacity-40")}>{m.rate || "—"}</div>
          {m.rate > 0 && !rateOk && <div className="-mt-1 text-[11px] font-bold text-warning">{t(rateKey)}</div>}
        </div>
        <div className="hidden text-right font-mono text-xl tabular-nums opacity-90 md:block">{started ? Number(m.depth).toFixed(1) : "—"}<span className="ml-0.5 text-xs opacity-60">cm</span></div>
        <div className="hidden md:block">
          <div className="mb-1 font-mono text-base font-bold tabular-nums">{m.correct_pct}%</div>
          <div className="h-2 overflow-hidden rounded-full bg-white/15">
            <div className={cn("h-full rounded-full transition-all duration-500", m.correct_pct >= 70 ? "bg-success" : m.correct_pct >= 50 ? "bg-warning" : "bg-danger")} style={{ width: `${m.correct_pct}%` }} />
          </div>
        </div>
        <div className="hidden text-right font-mono text-3xl font-black tabular-nums md:block">{m.score}</div>
      </div>
    </div>
  );
}

function Shell({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="dark min-h-dvh bg-gradient-hero text-navy-foreground">
      <div className="mx-auto flex min-h-dvh w-full max-w-[1600px] flex-col px-4 py-4 md:px-10 md:py-8">
        <header className="mb-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button asChild variant="glass" size="icon" aria-label={t("mon.back")}>
              <Link to="/instructor">
                <ArrowLeft />
              </Link>
            </Button>
            <Logo light className="hidden sm:flex" />
          </div>
          <div className="flex items-center gap-2">
            {right}
            <LangToggle className="border-white/20 bg-white/10 text-white hover:bg-white/20" />
            <ThemeToggle className="border-white/20 bg-white/10 text-white hover:bg-white/20" />
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}