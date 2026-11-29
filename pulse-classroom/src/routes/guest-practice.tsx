import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { KeyRound, Pause, Play, RotateCcw, Save, User, Users } from "lucide-react";
import { toast } from "sonner";
import { Screen } from "@/components/cpr/shell";
import { PracticePanel } from "@/components/cpr/practice-panel";
import { Card, RhythmPicker } from "@/components/cpr/widgets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useCompressionEngine } from "@/hooks/use-compression-engine";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-store";
import { computeMetrics, type Compression, type PracticeSession } from "@/lib/cpr";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/guest-practice")({
  component: GuestPractice,
});

const DURATION_OPTIONS = [
  { sec: 30, label: "30 วินาที", desc: "ทดลองระบบ" },
  { sec: 60, label: "1 นาที", desc: "ฝึกระยะสั้น" },
  { sec: 120, label: "2 นาที", desc: "ฝึกมาตรฐาน" },
] as const;

function GuestPractice() {
  const {
    prefs,
    setRhythm,
    setSettings,
    setGuestSession,
  } = useApp();

  const { t } = useI18n();
  const navigate = useNavigate();

  const [tab, setTab] = useState<"room" | "solo">("room");
  const [roomCode, setRoomCode] = useState("");
  const [guestName, setGuestName] = useState("");
  const [joining, setJoining] = useState(false);

  const [duration, setDuration] = useState(120);

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = roomCode.trim().toUpperCase();
    const cleanName = guestName.trim();

    if (cleanCode.length !== 6) {
      toast.error("กรุณากรอกรหัสห้อง 6 หลักให้ครบถ้วน");
      return;
    }
    if (!cleanName) {
      toast.error("กรุณากรอกชื่อของคุณก่อนเข้าห้องฝึก");
      return;
    }

    setJoining(true);
    try {
   const { data: roomId, error: joinError } = await (supabase.rpc as any)("join_classroom_guest", {
        _code: cleanCode,
        _display_name: cleanName,
      });

      if (joinError || !roomId) {
        const msg = joinError?.message ?? "";
        if (msg.includes("not found")) {
          toast.error("ไม่พบรหัสห้องนี้ กรุณาตรวจสอบอีกครั้ง");
        } else if (msg.includes("ended")) {
          toast.error("ห้องฝึกนี้จบการเรียนการสอนไปแล้ว");
        } else {
          toast.error("ไม่สามารถเข้าห้องได้ กรุณาตรวจสอบสิทธิ์ตารางใน Supabase");
        }
        return;
      }

      sessionStorage.setItem(
        `cpr_guest_room_${roomId}`,
        JSON.stringify({ displayName: cleanName }),
      );

      toast.success(`เข้าห้องฝึกสำเร็จ (${cleanName})`);
      navigate({ to: "/room/$roomId", params: { roomId } });
    } catch {
      toast.error("เกิดข้อผิดพลาดในการเข้าห้องฝึก");
    } finally {
      setJoining(false);
    }
  };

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
      traineeName: guestName.trim() || "Guest",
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
    durationSec: duration,
    sound: prefs.settings.sound,
    haptics: prefs.settings.haptics,
    onFinish,
  });

  const { status } = engine;

  return (
    <Screen
      title={t("guest.practiceTitle")}
      subtitle={tab === "room" ? "เข้าห้องฝึกกับผู้สอนโดยไม่ต้องลงทะเบียน" : t("prac.subtitle", { rhythm: prefs.rhythm })}
      back={false}
    >
      {status === "idle" && (
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-secondary p-1.5">
          <button
            type="button"
            onClick={() => setTab("room")}
            className={cn(
              "flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition sm:text-sm",
              tab === "room"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Users className="size-4" />
            เข้าห้องฝึก (รหัสห้อง)
          </button>
          <button
            type="button"
            onClick={() => setTab("solo")}
            className={cn(
              "flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition sm:text-sm",
              tab === "solo"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <User className="size-4" />
            ฝึกคนเดียว
          </button>
        </div>
      )}

      {tab === "room" && status === "idle" && (
        <Card className="space-y-4 p-6">
          <div className="flex flex-col items-center text-center">
            <span className="grid size-12 place-items-center rounded-full bg-primary-soft text-accent-foreground">
              <KeyRound className="size-6" />
            </span>
            <h2 className="mt-3 text-base font-extrabold">เข้าร่วมห้องเรียน CPR</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              กรอกรหัสห้อง 6 หลักจากหน้าจอผู้สอนและชื่อของคุณเพื่อเริ่มฝึกทันทีโดยไม่ต้องลงทะเบียน
            </p>
          </div>

          <form onSubmit={handleJoinRoom} className="space-y-4">
            <label className="block space-y-1.5">
              <span className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">
                รหัสห้อง (Room Code)
              </span>
              <Input
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.replace(/\W/g, "").slice(0, 6).toUpperCase())}
                inputMode="numeric"
                autoComplete="off"
                maxLength={6}
                placeholder="000000"
                className="h-14 text-center font-mono text-2xl font-bold tracking-[0.35em]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">
                ชื่อผู้เข้าฝึก (แสดงบนกระดานคะแนน)
              </span>
              <Input
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="เช่น น้องเอ / รหัสนักศึกษา"
                maxLength={40}
                className="h-12 text-base"
              />
            </label>

            <Button
              type="submit"
              size="xl"
              className="w-full"
              disabled={joining || roomCode.length !== 6 || !guestName.trim()}
            >
              {joining ? "กำลังเข้าห้องฝึก..." : "เข้าห้องฝึกเลย"}
            </Button>
          </form>
        </Card>
      )}

      {tab === "solo" && (
        <>
          {status === "idle" && (
            <Card className="space-y-3">
              <div className="text-sm font-bold">
                {t("prac.rhythm")}
              </div>

              <RhythmPicker
                value={prefs.rhythm}
                onChange={setRhythm}
              />

              <div className="space-y-2 pt-1">
                <div className="text-sm font-bold">{t("create.duration")}</div>
                <div className="grid grid-cols-3 gap-2">
                  {DURATION_OPTIONS.map((item) => (
                    <button
                      key={item.sec}
                      type="button"
                      onClick={() => setDuration(item.sec)}
                      aria-pressed={duration === item.sec}
                      className={cn(
                        "flex flex-col items-center justify-center rounded-2xl border-2 px-2 py-2.5 text-center transition",
                        duration === item.sec
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card hover:border-primary/40",
                      )}
                    >
                      <span className="text-xs font-extrabold sm:text-sm">{item.label}</span>
                      <span
                        className={cn(
                          "mt-0.5 text-[11px]",
                          duration === item.sec ? "text-primary-foreground/85" : "text-muted-foreground",
                        )}
                      >
                        {item.desc}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between text-sm font-medium">
                {t("prac.metronome")}
                <Switch
                  checked={prefs.settings.sound}
                  onCheckedChange={(v) => setSettings({ sound: v })}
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
        </>
      )}
    </Screen>
  );
}