import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesUpdate } from "@/integrations/supabase/types";
import type { PracticeSession, Rhythm, SeriesPoint, SessionMetrics } from "./cpr";
import { claimPendingInstructorCode } from "./instructor";

export type Role = "instructor" | "trainee";
export type GuestSession = PracticeSession | null;

export type AppUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  institution: string;
  studentId?: string | null;
  position?: string | null;
  certificateNo?: string | null;
};

export type Preferences = {
  theme: "light" | "dark";
  rhythm: Rhythm;
  settings: { sound: boolean; haptics: boolean; notifications: boolean; autoDemo: boolean };
};

const PREFS_KEY = "cprsync:preferences:v2";
const defaultPrefs: Preferences = {
  theme: "light",
  rhythm: 110,
  settings: { sound: true, haptics: true, notifications: true, autoDemo: false },
};

export type NewSession = SessionMetrics & {
  mode: "individual" | "classroom";
  rhythm: number;
  durationSec: number;
  classroomId?: string | null;
  series: SeriesPoint[];
};

type Ctx = {
  ready: boolean;
  user: AppUser | null;
  sessions: PracticeSession[];
  guestSession: GuestSession;
  setGuestSession: (session: PracticeSession | null) => void;
  isGuest: boolean;
  startGuest: () => void;
  exitGuest: () => void;
  prefs: Preferences;
  toggleTheme: () => void;
  setRhythm: (r: Rhythm) => void;
  setSettings: (s: Partial<Preferences["settings"]>) => void;
  updateProfile: (p: Partial<Pick<AppUser, "name" | "institution" | "studentId" | "position" | "certificateNo">>) => Promise<void>;
  saveSession: (s: NewSession) => Promise<PracticeSession>;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AppContext = createContext<Ctx | null>(null);

export function mapSession(row: Tables<"cpr_sessions">): PracticeSession {
  const data = row.session_data as { series?: unknown } | null;
  const raw = Array.isArray(data?.series) ? (data!.series as SeriesPoint[]) : [];
  return {
    id: row.id,
    date: row.created_at,
    mode: row.mode === "classroom" ? "classroom" : "individual",
    rhythm: row.rhythm,
    durationSec: row.duration_sec,
    classroomId: row.classroom_id,
    traineeName: row.trainee_name,
    count: row.compression_count,
    avgRate: row.avg_rate,
    avgDepth: Number(row.avg_depth),
    rateAcc: row.rate_accuracy,
    depthAcc: row.depth_accuracy,
    handAcc: row.hand_accuracy,
    recoilAcc: row.recoil_accuracy,
    correctPct: row.correct_percentage,
    consistency: row.consistency,
    score: row.score,
    series: raw.filter((p) => p && typeof p.i === "number" && typeof p.depth === "number"),
  };
}

async function loadUser(id: string, email: string, meta: Record<string, unknown>) {
  const [{ data: profile }, { data: roles }, { data: rows }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", id).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", id),
    supabase.from("cpr_sessions").select("*").eq("user_id", id).order("created_at", { ascending: false }).limit(100),
  ]);
  const user: AppUser = {
    id,
    email,
    name: profile?.["full_name"] || (typeof meta["full_name"] === "string" ? meta["full_name"] : typeof meta["name"] === "string" ? meta["name"] : "Trainee"),
    role: roles?.some((r) => r.role === "instructor") ? "instructor" : "trainee",
    institution: profile?.["institution"] ?? "",
    studentId: profile?.["student_id"] ?? null,
    position: profile?.["position"] ?? null,
    certificateNo: profile?.["certificate_no"] ?? null,
  };
  return { user, sessions: (rows ?? []).map(mapSession) };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [prefs, setPrefs] = useState<Preferences>(defaultPrefs);
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [user, setUser] = useState<AppUser | null>(null);
  const [sessions, setSessions] = useState<PracticeSession[]>([]);
  const [guestSession, setGuestSession] = useState<GuestSession>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [ready, setReady] = useState(false);

  const hydrate = useCallback(async (authUser: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null) => {
    if (!authUser) {
      setUser(null);
      setSessions([]);
      setReady(true);
      return;
    }
    const res = await loadUser(authUser.id, authUser.email ?? "", authUser.user_metadata ?? {});
    setUser(res.user);
    setSessions(res.sessions);
    setReady(true);
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) {
        const p = JSON.parse(raw) as Partial<Preferences>;
        setPrefs((d) => ({ ...d, ...p, settings: { ...d.settings, ...p.settings } }));
      }
    } catch {
      /* ignore corrupt preferences */
    }
    setPrefsLoaded(true);

    let alive = true;
    supabase.auth.getUser().then(({ data }) => {
      if (alive) {
        void hydrate(data.user);
      }
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      router.invalidate();
      if (event === "SIGNED_OUT") {
        setUser(null);
        setSessions([]);
      } else {
        // Defer DB calls out of the auth callback to avoid deadlocks.
        window.setTimeout(async () => {
          if (!alive) return;
          // Email-confirmation flow: redeem the instructor code typed at sign-up (if any).
          if (event === "SIGNED_IN" && session?.user) await claimPendingInstructorCode();
          if (alive) hydrate(session?.user ?? null);
        }, 0);
      }
    });
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, [hydrate, router]);

  useEffect(() => {
    if (prefsLoaded) localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  }, [prefs, prefsLoaded]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", prefs.theme === "dark");
  }, [prefs.theme]);

  const refresh = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    await hydrate(data.user);
  }, [hydrate]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSessions([]);
  }, []);
  const startGuest = useCallback(() => {
    setUser(null);
    setSessions([]);
    setGuestSession(null);
    setIsGuest(true);
  }, []);

  const exitGuest = useCallback(() => {
    setGuestSession(null);
    setIsGuest(false);
  }, []);

  const updateProfile = useCallback<Ctx["updateProfile"]>(
    async (p) => {
      if (!user) return;
      const patch: TablesUpdate<"profiles"> = {
        updated_at: new Date().toISOString(),
      };
      if (p.name !== undefined) patch["full_name"] = p.name;
      if (p.institution !== undefined) patch["institution"] = p.institution;
      if (p.studentId !== undefined) patch["student_id"] = p.studentId || null;
      if (p.position !== undefined) patch["position"] = p.position || null;
      if (p.certificateNo !== undefined) patch["certificate_no"] = p.certificateNo || null;
      const { error } = await supabase.from("profiles").update(patch).eq("id", user.id);
      if (error) throw error;
      setUser((u) => (u ? { ...u, ...p } : u));
    },
    [user],
  );

  const saveSession = useCallback<Ctx["saveSession"]>(
    async (s) => {
      if (!user) throw new Error("Sign in before saving a practice session.");
      const { data, error } = await supabase
        .from("cpr_sessions")
        .insert({
          user_id: user.id,
          trainee_name: user.name,
          classroom_id: s.classroomId ?? null,
          mode: s.mode,
          rhythm: s.rhythm,
          duration_sec: s.durationSec,
          compression_count: s.count,
          avg_rate: s.avgRate,
          avg_depth: s.avgDepth,
          rate_accuracy: s.rateAcc,
          depth_accuracy: s.depthAcc,
          hand_accuracy: s.handAcc,
          recoil_accuracy: s.recoilAcc,
          correct_percentage: s.correctPct,
          consistency: s.consistency,
          score: s.score,
          session_data: { series: s.series },
        })
        .select("*")
        .single();
      if (error) throw error;
      const saved = mapSession(data);
      setSessions((prev) => [saved, ...prev]);
      return saved;
    },
    [user],
  );

  const value = useMemo<Ctx>(
    () => ({
      ready,
      user,
      sessions,
      guestSession,
      setGuestSession,
      isGuest,
      startGuest,
      exitGuest,
      prefs,
      toggleTheme: () =>
        setPrefs((p) => ({
          ...p,
          theme: p.theme === "dark" ? "light" : "dark",
        })),
      setRhythm: (rhythm) =>
        setPrefs((p) => ({ ...p, rhythm })),
      setSettings: (s) =>
        setPrefs((p) => ({
          ...p,
          settings: { ...p.settings, ...s },
        })),
      updateProfile,
      saveSession,
      refresh,
      signOut,
    }),
    [
      ready,
      user,
      sessions,
      guestSession,
      setGuestSession,
      isGuest,
      startGuest,
      exitGuest,
      prefs,
      updateProfile,
      saveSession,
      refresh,
      signOut,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
