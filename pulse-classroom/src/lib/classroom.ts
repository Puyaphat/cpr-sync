import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Room = Tables<"classrooms">;
export type Member = Tables<"classroom_members">;

export type RoomStatus = "waiting" | "live" | "paused" | "ended";

export function statusLabel(s: string) {
  return s === "live" ? "Live" : s === "paused" ? "Paused" : s === "ended" ? "Ended" : "Waiting";
}

/** Loads one classroom with its roster and keeps both live via realtime. */
export function useRoom(roomId: string | undefined) {
  const [room, setRoom] = useState<Room | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!roomId) return;
    const [r, m] = await Promise.all([
      supabase.from("classrooms").select("*").eq("id", roomId).maybeSingle(),
      supabase.from("classroom_members").select("*").eq("classroom_id", roomId).order("joined_at"),
    ]);
    if (r.error) setError(r.error.message);
    else if (!r.data) setError("Classroom not found or you don't have access.");
    else setError(null);
    setRoom(r.data ?? null);
    setMembers(m.data ?? []);
    setLoading(false);
  }, [roomId]);

  useEffect(() => {
    if (!roomId) {
      setLoading(false);
      setError("No classroom selected.");
      return;
    }
    load();
    const channel = supabase
      .channel(`room-${roomId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "classrooms", filter: `id=eq.${roomId}` }, (p) => {
        if (p.eventType === "DELETE") setRoom(null);
        else setRoom(p.new as Room);
      })
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "classroom_members", filter: `classroom_id=eq.${roomId}` },
        (p) => {
          setMembers((prev) => {
            if (p.eventType === "DELETE") return prev.filter((x) => x.id !== (p.old as Member).id);
            const row = p.new as Member;
            const i = prev.findIndex((x) => x.id === row.id);
            if (i === -1) return [...prev, row];
            const next = [...prev];
            next[i] = row;
            return next;
          });
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId, load]);

  return { room, members, loading, error, reload: load };
}

export async function setRoomStatus(roomId: string, status: RoomStatus, opts: { resume?: boolean } = {}) {
  const patch: Partial<Room> = { status };
  if (status === "live" && !opts.resume) patch.started_at = new Date().toISOString();
  if (status === "ended") patch.ended_at = new Date().toISOString();
  const { error } = await supabase.from("classrooms").update(patch).eq("id", roomId);
  if (error) throw error;
}
