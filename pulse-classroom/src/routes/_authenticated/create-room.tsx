import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { InstructorOnly, Screen } from "@/components/cpr/shell";
import { Card, RhythmPicker } from "@/components/cpr/widgets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-store";
import type { Rhythm } from "@/lib/cpr";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/create-room")({
  head: () => ({ meta: [{ title: "Create room — CPR Sync" }] }),
  component: () => (
    <Screen title="" back backTo="/instructor" nav={false}>
      <InstructorOnly>
        <CreateRoom />
      </InstructorOnly>
    </Screen>
  ),
});

const DURATION_OPTIONS = [
  { sec: 30, label: "30 วินาที", desc: "ทดลองระบบ" },
  { sec: 60, label: "1 นาที", desc: "ฝึกระยะสั้น" },
  { sec: 120, label: "2 นาที", desc: "ฝึกมาตรฐาน" },
] as const;

function CreateRoom() {
  const { prefs, setRhythm } = useApp();
  const { t } = useI18n();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [duration, setDuration] = useState(120);
  const [busy, setBusy] = useState(false);

  const create = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error(t("create.nameRequired"));
      return;
    }
    setBusy(true);
    const { data, error } = await supabase.rpc("create_classroom", { _name: name.trim(), _rhythm: prefs.rhythm, _duration_sec: duration });
    setBusy(false);
    if (error || !data) {
      toast.error(error?.message ?? t("common.errorGeneric"));
      return;
    }
    qc.invalidateQueries({ queryKey: ["my-rooms"] });
    navigate({ to: "/monitor/$roomId", params: { roomId: data.id } });
  };

  return (
    <form onSubmit={create} className="space-y-4">
      <div>
        <h2 className="text-2xl font-extrabold">{t("create.title")}</h2>
        <p className="text-sm text-muted-foreground">{t("create.subtitle")}</p>
      </div>
      <Card className="space-y-2">
        <label className="text-sm font-bold" htmlFor="room-name">
          {t("create.name")}
        </label>
        <Input id="room-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder={t("create.namePlaceholder")} />
      </Card>
      <Card className="space-y-3">
        <div className="text-sm font-bold">{t("create.rhythm")}</div>
        <RhythmPicker value={prefs.rhythm} onChange={(r: Rhythm) => setRhythm(r)} />
      </Card>
      <Card className="space-y-3">
        <div className="text-sm font-bold">{t("create.duration")}</div>
        <div className="grid grid-cols-3 gap-2">
          {DURATION_OPTIONS.map((item) => (
            <button
              key={item.sec}
              type="button"
              onClick={() => setDuration(item.sec)}
              aria-pressed={duration === item.sec}
              className={cn(
                "flex flex-col items-center justify-center rounded-2xl border-2 px-2 py-3 text-center transition",
                duration === item.sec
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card hover:border-primary/40",
              )}
            >
              <span className="text-sm font-extrabold">{item.label}</span>
              <span
                className={cn(
                  "mt-0.5 text-xs",
                  duration === item.sec ? "text-primary-foreground/85" : "text-muted-foreground",
                )}
              >
                {item.desc}
              </span>
            </button>
          ))}
        </div>
      </Card>
      <Button type="submit" size="xl" className="w-full" disabled={busy}>
        {busy ? t("create.creating") : t("create.submit")}
      </Button>
    </form>
  );
}