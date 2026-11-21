import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { computeMetrics, type Compression } from "@/lib/cpr";

type Status = "idle" | "running" | "paused" | "finished";

function gaussian() {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/**
 * Drives a practice session. Each tap (or auto-demo beat) is one compression; rate comes from
 * the time between taps. Depth, hand position and recoil are simulated because a phone has no
 * mannequin sensor.
 */
export function useCompressionEngine({
  rhythm,
  durationSec,
  autoDemo,
  sound,
  haptics,
  onFinish,
}: {
  rhythm: number;
  durationSec?: number;
  autoDemo: boolean;
  sound: boolean;
  haptics: boolean;
  onFinish?: (compressions: Compression[], elapsed: number) => void;
}) {
  const [status, setStatus] = useState<Status>("idle");
  const [compressions, setCompressions] = useState<Compression[]>([]);
  const [elapsedMs, setElapsedMs] = useState(0);
  const lastTap = useRef<number | null>(null);
  const startedAt = useRef<number | null>(null);
  const accumulated = useRef(0);
  const audio = useRef<AudioContext | null>(null);
  const compsRef = useRef<Compression[]>([]);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;

  const elapsedNow = useCallback(
    () => accumulated.current + (startedAt.current ? performance.now() - startedAt.current : 0),
    [],
  );

  const compress = useCallback(() => {
    if (status !== "running") return;
    const now = performance.now();
    const interval = lastTap.current ? now - lastTap.current : null;
    lastTap.current = now;
    const rate = interval && interval < 2000 ? Math.round(60000 / interval) : null;
    const fast = rate !== null && rate > 130;
    const c: Compression = {
      i: compsRef.current.length + 1,
      rate,
      depth: Math.round(Math.max(3.2, Math.min(7.4, 5.5 + gaussian() * 0.38 - (fast ? 0.35 : 0))) * 10) / 10,
      handOk: Math.random() < 0.95,
      recoilOk: Math.random() < (fast ? 0.75 : 0.94),
    };
    compsRef.current = [...compsRef.current, c];
    setCompressions(compsRef.current);
    if (haptics && typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(12);
  }, [status, haptics]);

  const finish = useCallback(() => {
    const elapsed = elapsedNow();
    accumulated.current = elapsed;
    startedAt.current = null;
    setElapsedMs(elapsed);
    setStatus("finished");
    finishRef.current?.(compsRef.current, Math.round(elapsed / 1000));
  }, [elapsedNow]);

  const start = useCallback(() => {
    if (status === "running") return;
    if (status === "finished" || status === "idle") {
      compsRef.current = [];
      setCompressions([]);
      accumulated.current = 0;
      setElapsedMs(0);
    }
    lastTap.current = null;
    startedAt.current = performance.now();
    setStatus("running");
    if (sound && !audio.current && typeof window !== "undefined") {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctor) audio.current = new Ctor();
    }
  }, [status, sound]);

  const pause = useCallback(() => {
    if (status !== "running") return;
    accumulated.current = elapsedNow();
    startedAt.current = null;
    lastTap.current = null;
    setElapsedMs(accumulated.current);
    setStatus("paused");
  }, [status, elapsedNow]);

  const reset = useCallback(() => {
    compsRef.current = [];
    setCompressions([]);
    accumulated.current = 0;
    startedAt.current = null;
    lastTap.current = null;
    setElapsedMs(0);
    setStatus("idle");
  }, []);

  // Clock + time limit
  useEffect(() => {
    if (status !== "running") return;
    const id = window.setInterval(() => {
      const e = elapsedNow();
      setElapsedMs(e);
      if (durationSec && e >= durationSec * 1000) finish();
    }, 200);
    return () => window.clearInterval(id);
  }, [status, durationSec, elapsedNow, finish]);

  // Metronome beat (audio) and auto-demo compressions
  useEffect(() => {
    if (status !== "running") return;
    const beat = 60000 / rhythm;
    let timer: number;
    const tick = () => {
      if (sound && audio.current) {
        const ctx = audio.current;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = 880;
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.06);
        osc.connect(gain).connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.07);
      }
      if (autoDemo) compress();
      timer = window.setTimeout(tick, autoDemo ? beat + gaussian() * beat * 0.06 : beat);
    };
    timer = window.setTimeout(tick, beat);
    return () => window.clearTimeout(timer);
  }, [status, rhythm, sound, autoDemo, compress]);

  // Space bar compresses
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      e.preventDefault();
      compress();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [compress]);

  const metrics = useMemo(() => computeMetrics(compressions, rhythm), [compressions, rhythm]);
  const recent = compressions.slice(-5).map((c) => c.rate).filter((r): r is number => r !== null);
  const currentRate = recent.length ? Math.round(recent.reduce((a, b) => a + b, 0) / recent.length) : 0;
  const last = compressions.at(-1) ?? null;

  return { status, compressions, metrics, currentRate, last, elapsedSec: Math.floor(elapsedMs / 1000), start, pause, reset, finish, compress };
}
