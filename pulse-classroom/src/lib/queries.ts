import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { mapSession } from "./app-store";

/** Classrooms owned by the signed-in instructor, newest first, with member counts. */
export const myRoomsQuery = () =>
  queryOptions({
    queryKey: ["my-rooms"],
    queryFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return [];
      const { data, error } = await supabase
        .from("classrooms")
        .select("*, classroom_members(count)")
        .eq("instructor_id", auth.user.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).map((r) => {
        const { classroom_members, ...room } = r as typeof r & { classroom_members: { count: number }[] };
        return { ...room, memberCount: classroom_members?.[0]?.count ?? 0 };
      });
    },
  });

/** Practice sessions recorded in the instructor's classrooms (RLS limits rows to own rooms). */
export const classSessionsQuery = () =>
  queryOptions({
    queryKey: ["class-sessions"],
    queryFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return [];
      const { data, error } = await supabase
        .from("cpr_sessions")
        .select("*")
        .not("classroom_id", "is", null)
        .neq("user_id", auth.user.id)
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return (data ?? []).map((row) => ({ ...mapSession(row), userId: row.user_id }));
    },
  });

export type ClassSession = Awaited<ReturnType<NonNullable<ReturnType<typeof classSessionsQuery>["queryFn"]>>>[number];
