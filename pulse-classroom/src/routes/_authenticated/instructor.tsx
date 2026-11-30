import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HeartPulse, MonitorPlay, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { InstructorOnly, Screen } from "@/components/cpr/shell";
import { Card, EmptyState, Pill, type Tone } from "@/components/cpr/widgets";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { formatDuration } from "@/lib/cpr";
import { useI18n, type TKey } from "@/lib/i18n";
import { myRoomsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/instructor")({
  head: () => ({ meta: [{ title: "My classrooms — CPR Sync" }] }),
  component: () => (
    <Screen title="CPR Sync" back={false}>
      <InstructorOnly>
        <InstructorDashboard />
      </InstructorOnly>
    </Screen>
  ),
});

function statusInfo(status: string): { key: TKey; tone: Tone } {
  if (status === "live") return { key: "mon.live", tone: "danger" };
  if (status === "paused") return { key: "mon.paused", tone: "warning" };
  if (status === "ended") return { key: "mon.ended", tone: "muted" };
  return { key: "mon.lobby", tone: "info" };
}

function InstructorDashboard() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const rooms = useQuery(myRoomsQuery());

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("classrooms").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("inst.deleted"));
      qc.invalidateQueries({ queryKey: ["my-rooms"] });
    },
    onError: () => toast.error(t("common.errorGeneric")),
  });

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold">{t("inst.title")}</h2>
          <p className="text-sm text-muted-foreground">{t("inst.subtitle")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" asChild>
            <Link to="/practice">
              <HeartPulse /> {t("home.individual")}
            </Link>
          </Button>
          <Button asChild>
            <Link to="/create-room">
              <Plus /> {t("inst.create")}
            </Link>
          </Button>
        </div>
      </div>

      {rooms.isLoading && <p className="py-10 text-center text-sm text-muted-foreground">{t("common.loading")}</p>}
      {rooms.data?.length === 0 && (
        <EmptyState
          icon={Users}
          title={t("inst.empty")}
          text={t("inst.emptyText")}
          action={
            <div className="flex items-center justify-center gap-2">
              <Button variant="outline" asChild>
                <Link to="/practice">{t("home.individual")}</Link>
              </Button>
              <Button asChild>
                <Link to="/create-room">{t("inst.create")}</Link>
              </Button>
            </div>
          }
        />
      )}

      <div className="space-y-3">
        {rooms.data?.map((r) => {
          const st = statusInfo(r.status);
          return (
            <Card key={r.id} className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate font-bold">{r.name}</div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {r.rhythm} {t("common.cpm")} · {formatDuration(r.duration_sec)} · {t("inst.members", { n: r.memberCount })}
                  </div>
                </div>
                <Pill tone={st.tone}>{t(st.key)}</Pill>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-2xl bg-secondary px-4 py-2 font-mono text-xl font-extrabold tracking-[0.25em]">{r.code}</span>
                <Button asChild className="flex-1">
                  <Link to="/monitor/$roomId" params={{ roomId: r.id }}>
                    <MonitorPlay /> {t("inst.open")}
                  </Link>
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={t("common.delete")}
                  onClick={() => window.confirm(t("inst.deleteConfirm", { name: r.name })) && remove.mutate(r.id)}
                >
                  <Trash2 />
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}