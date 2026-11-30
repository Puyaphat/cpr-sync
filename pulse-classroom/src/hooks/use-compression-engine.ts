import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { computeMetrics, type Compression } from "@/lib/cpr";

type Status = "idle" | "running" | "paused" | "finished";
export type SensorStatus = "idle" | "calibrating" | "active" | "permission_denied" | "unsupported";
export type CountdownStep = 1 | 2 | 3;

// ปรับให้จับแรงกดนุ่มนวลขึ้นบนหุ่น (หลังหัก baseline แล้ว)
const ACCEL_PEAK_THRESHOLD = 3.8;
const RELEASE_THRESHOLD = 1.2;
const MIN_COMPRESSION_INTERVAL_MS = 320; // กันนับเบิ้ล (~187 CPM max)
const MAX_INTERVAL_FOR_RATE_MS = 2500;
const CALIBRATION_MS = 800; // วางเครื่องนิ่ง ๆ 0.8s แรกเพื่อวัดค่าฐานของเครื่อง
const MAX_TILT_DEG = 25;

type MotionPermissionCtor = {
  requestPermission?: () => Promise<"granted" | "denied">;
};

export function useCompressionEngine({
  rhythm,
  durationSec,
  sound,
  haptics,
  onFinish,
}: {
  rhythm: number;
  durationSec?: number;
  sound: boolean;
  haptics: boolean;
  onFinish?: (compressions: Compression[], elapsed: number) => void;
}) {
  const [status, setStatus] = useState<Status>("idle");
  const [sensorStatus, setSensorStatus] = useState<SensorStatus>("idle");
  const [compressions, setCompressions] = useState<Compression[]>([]);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [countdown, setCountdown] = useState<CountdownStep | null>(null);

  const lastAcceptedAt = useRef<number | null>(null);
  const startedAt = useRef<number | null>(null);
  const accumulated = useRef(0);
  const audio = useRef<AudioContext | null>(null);
  const compsRef = useRef<Compression[]>([]);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;
  const countdownTimer = useRef<number | null>(null);

  // Baseline & signal tracking (แยกขาดจาก metronome)
  const runStartedPerf = useRef<number>(0);
  const baselineSamples = useRef<number[]>([]);
  const baselineMag = useRef<number>(0);
  const smoothDelta = useRef<number>(0);
  const peakDelta = useRef<number>(0);
  const inDownstroke = useRef<boolean>(false);
  const tiltDeg = useRef<number>(0);
  const gyroSpin = useRef<number>(0);

  // รวมการสร้าง/ปลดล็อก AudioContext และการตีเสียงเมโทรนอมไว้ในฟังก์ชันเดียว
  const triggerMetronomeBeat = useCallback(
    (options?: { unlockOnly?: boolean; goTone?: boolean }) => {
      if (!sound || typeof window === "undefined") return;

      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;

      if (!audio.current) {
        audio.current = new Ctor();
      }

      const ctx = audio.current;
      if (ctx.state === "suspended") {
        void ctx.resume();
      }

      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "square";
        const freq = options?.unlockOnly ? 880 : options?.goTone ? 1320 : 1000;
        osc.frequency.setValueAtTime(freq, now);

        const peakGain = options?.unlockOnly ? 0.03 : options?.goTone ? 0.2 : 0.15;
        const duration = options?.unlockOnly ? 0.035 : options?.goTone ? 0.14 : 0.08;

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(peakGain, now + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + duration + 0.005);
      } catch {
        // ignore audio errors
      }
    },
    [sound],
  );

  const clearCountdownTimer = useCallback(() => {
    if (countdownTimer.current !== null) {
      window.clearTimeout(countdownTimer.current);
      countdownTimer.current = null;
    }
    setCountdown(null);
  }, []);

  // บันทึกการกดจริงจากแรงมือบนหุ่นเท่านั้น
  const recordRealCompression = useCallback(
    (peakForce: number) => {
      const now = performance.now();
      const interval = lastAcceptedAt.current ? now - lastAcceptedAt.current : null;
      if (interval !== null && interval < MIN_COMPRESSION_INTERVAL_MS) return;

      lastAcceptedAt.current = now;
      const rate =
        interval && interval < MAX_INTERVAL_FOR_RATE_MS ? Math.round(60000 / interval) : null;
      const fast = rate !== null && rate > 130;

      // ปรับให้ค่าความลึกตอบสนองนุ่มนวลขึ้นเมื่อลด threshold ลง
      const normalizedForce = Math.max(0, peakForce - ACCEL_PEAK_THRESHOLD);
      const estimatedDepth =
        Math.round(
          Math.max(
            4.2,
            Math.min(6.5, 4.8 + Math.min(1.5, normalizedForce * 0.25) - (fast ? 0.2 : 0)),
          ) * 10,
        ) / 10;

      const estimatedHandOk = tiltDeg.current <= MAX_TILT_DEG && gyroSpin.current < 180;
      const estimatedRecoilOk = interval === null ? true : interval >= 380 && !fast;

      const c: Compression = {
        i: compsRef.current.length + 1,
        rate,
        depth: estimatedDepth,
        handOk: estimatedHandOk,
        recoilOk: estimatedRecoilOk,
      };

      compsRef.current = [...compsRef.current, c];
      setCompressions(compsRef.current);

      if (haptics && typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate?.(12);
      }
    },
    [haptics],
  );

  // คงฟังก์ชัน compress ไว้สำหรับกดปุ่ม/Spacebar ในโหมดทดสอบ manual เท่านั้น (ไม่ผูกกับ metronome)
  const compress = useCallback(() => {
    if (status !== "running") return;
    const now = performance.now();
    const interval = lastAcceptedAt.current ? now - lastAcceptedAt.current : null;
    if (interval !== null && interval < MIN_COMPRESSION_INTERVAL_MS) return;
    lastAcceptedAt.current = now;
    const rate =
      interval && interval < MAX_INTERVAL_FOR_RATE_MS ? Math.round(60000 / interval) : null;

    const c: Compression = {
      i: compsRef.current.length + 1,
      rate,
      depth: 5.2,
      handOk: true,
      recoilOk: true,
    };
    compsRef.current = [...compsRef.current, c];
    setCompressions(compsRef.current);
  }, [status]);

  const elapsedNow = useCallback(
    () => accumulated.current + (startedAt.current ? performance.now() - startedAt.current : 0),
    [],
  );

  const finish = useCallback(() => {
    clearCountdownTimer();
    const elapsed = elapsedNow();
    accumulated.current = elapsed;
    startedAt.current = null;
    inDownstroke.current = false;
    peakDelta.current = 0;
    setElapsedMs(elapsed);
    setStatus("finished");
    finishRef.current?.(compsRef.current, Math.round(elapsed / 1000));
  }, [clearCountdownTimer, elapsedNow]);

  const requestSensorPermissions = useCallback(async () => {
    if (typeof window === "undefined" || !("DeviceMotionEvent" in window)) {
      setSensorStatus("unsupported");
      return;
    }

    const motionCtor = window.DeviceMotionEvent as unknown as MotionPermissionCtor;
    const orientCtor = (window as unknown as { DeviceOrientationEvent?: MotionPermissionCtor })
      .DeviceOrientationEvent;

    try {
      if (typeof motionCtor.requestPermission === "function") {
        const res = await motionCtor.requestPermission();
        if (res !== "granted") {
          setSensorStatus("permission_denied");
          return;
        }
      }
      if (orientCtor && typeof orientCtor.requestPermission === "function") {
        await orientCtor.requestPermission();
      }
      setSensorStatus("calibrating");
    } catch {
      setSensorStatus("permission_denied");
    }
  }, []);

  const resetSignalState = useCallback(() => {
    lastAcceptedAt.current = null;
    baselineSamples.current = [];
    baselineMag.current = 0;
    smoothDelta.current = 0;
    peakDelta.current = 0;
    inDownstroke.current = false;
    runStartedPerf.current = performance.now();
  }, []);

  const beginLiveSession = useCallback(() => {
    resetSignalState();
    startedAt.current = performance.now();
    setStatus("running");
    triggerMetronomeBeat({ goTone: true });
  }, [resetSignalState, triggerMetronomeBeat]);

  const start = useCallback(async () => {
    if (status === "running" || countdown !== null) return;
    if (status === "finished" || status === "idle") {
      compsRef.current = [];
      setCompressions([]);
      accumulated.current = 0;
      setElapsedMs(0);
    }

    // ปลดล็อกเสียงทันทีในจังหวะกดปุ่ม และขอสิทธิ์เซนเซอร์ก่อนนับ 3 2 1
    triggerMetronomeBeat({ unlockOnly: true });
    await requestSensorPermissions();

    const steps: CountdownStep[] = [3, 2, 1];
    let stepIndex = 0;

    const emitCountdownStep = () => {
      const currentStep = steps[stepIndex];
      if (!currentStep) return;
      setCountdown(currentStep);
      triggerMetronomeBeat(); // ดังพร้อมขึ้นเลข 3, 2, 1
      stepIndex += 1;

      if (stepIndex < steps.length) {
        countdownTimer.current = window.setTimeout(emitCountdownStep, 1000);
      } else {
        countdownTimer.current = window.setTimeout(() => {
          countdownTimer.current = null;
          setCountdown(null);
          beginLiveSession();
        }, 1000);
      }
    };

    emitCountdownStep();
  }, [status, countdown, triggerMetronomeBeat, requestSensorPermissions, beginLiveSession]);

  const pause = useCallback(() => {
    clearCountdownTimer();
    if (status !== "running") return;
    accumulated.current = elapsedNow();
    startedAt.current = null;
    inDownstroke.current = false;
    peakDelta.current = 0;
    setElapsedMs(accumulated.current);
    setStatus("paused");
  }, [clearCountdownTimer, status, elapsedNow]);

  const reset = useCallback(() => {
    clearCountdownTimer();
    compsRef.current = [];
    setCompressions([]);
    accumulated.current = 0;
    startedAt.current = null;
    resetSignalState();
    setElapsedMs(0);
    setSensorStatus("idle");
    setStatus("idle");
  }, [clearCountdownTimer, resetSignalState]);

  useEffect(() => {
    return () => {
      if (countdownTimer.current !== null) {
        window.clearTimeout(countdownTimer.current);
      }
    };
  }, []);

  // อ่าน Accelerometer + Gyroscope เฉพาะตอนกำลังฝึกจริง (หลังนับ 3 2 1 เสร็จ)
  useEffect(() => {
    if (status !== "running" || countdown !== null || typeof window === "undefined") return;

    const onMotion = (e: DeviceMotionEvent) => {
      const hasLinear =
        e.acceleration &&
        e.acceleration.x !== null &&
        e.acceleration.y !== null &&
        e.acceleration.z !== null;

      const src = hasLinear ? e.acceleration! : e.accelerationIncludingGravity;
      if (!src) return;

      const x = src.x ?? 0;
      const y = src.y ?? 0;
      const z = src.z ?? 0;
      const mag = Math.sqrt(x * x + y * y + z * z);

      const now = performance.now();
      const sinceStart = now - runStartedPerf.current;

      // ช่วง calibrate 0.8s แรก: เก็บค่าฐานตอนวางเครื่องนิ่ง ๆ บนหุ่น ยังไม่นับการกด
      if (sinceStart < CALIBRATION_MS) {
        baselineSamples.current.push(mag);
        const sum = baselineSamples.current.reduce((a, b) => a + b, 0);
        baselineMag.current = sum / baselineSamples.current.length;
        return;
      }

      if (sensorStatus === "calibrating") {
        setSensorStatus("active");
      }

      // ถ้าใช้ accelerationIncludingGravity ให้หักค่าฐานที่วัดได้ตอนวางนิ่งออก (หรือ ~9.81 ถ้า sample น้อย)
      const base = hasLinear
        ? 0
        : baselineMag.current > 0
          ? baselineMag.current
          : 9.81;

      const rawDelta = Math.abs(mag - base);
      // Low-pass filter สมดุลระหว่างความไวกับความนิ่ง
      smoothDelta.current = smoothDelta.current * 0.35 + rawDelta * 0.65;

      if (e.rotationRate) {
        const rx = Math.abs(e.rotationRate.alpha ?? 0);
        const ry = Math.abs(e.rotationRate.beta ?? 0);
        const rz = Math.abs(e.rotationRate.gamma ?? 0);
        gyroSpin.current = Math.max(rx, ry, rz);
      }

      // ตรวจจับยอดคลื่นการกดลงบนหุ่น แล้วนับเมื่อผ่านจุดสูงสุดและเริ่มคลายตัว
      if (smoothDelta.current >= ACCEL_PEAK_THRESHOLD) {
        inDownstroke.current = true;
        peakDelta.current = Math.max(peakDelta.current, smoothDelta.current);
      } else if (inDownstroke.current && smoothDelta.current <= RELEASE_THRESHOLD) {
        const force = peakDelta.current;
        inDownstroke.current = false;
        peakDelta.current = 0;
        recordRealCompression(force);
      }
    };

    const onOrientation = (e: DeviceOrientationEvent) => {
      const beta = Math.abs(e.beta ?? 0);
      const gamma = Math.abs(e.gamma ?? 0);
      const tiltFromFlat = Math.max(Math.abs(beta - 90), gamma);
      tiltDeg.current = Math.min(tiltFromFlat, beta, gamma);
    };

    window.addEventListener("devicemotion", onMotion);
    window.addEventListener("deviceorientation", onOrientation);
    return () => {
      window.removeEventListener("devicemotion", onMotion);
      window.removeEventListener("deviceorientation", onOrientation);
    };
  }, [status, countdown, sensorStatus, recordRealCompression]);

  // Clock + time limit (30s / 60s หรือตาม durationSec ที่ส่งเข้ามา)
  useEffect(() => {
    if (status !== "running" || countdown !== null) return;
    const id = window.setInterval(() => {
      const e = elapsedNow();
      setElapsedMs(e);
      if (typeof durationSec === "number" && durationSec > 0 && e >= durationSec * 1000) {
        finish();
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [status, countdown, durationSec, elapsedNow, finish]);

  // Metronome guide beat ONLY (ไม่บวกจำนวนครั้งอัตโนมัติ)
  useEffect(() => {
    if (status !== "running" || countdown !== null || !sound) return;
    const beatMs = 60000 / Math.max(40, Math.min(200, rhythm));
    let timer: number;

    const tick = () => {
      triggerMetronomeBeat();
      timer = window.setTimeout(tick, beatMs);
    };

    timer = window.setTimeout(tick, beatMs);
    return () => window.clearTimeout(timer);
  }, [status, countdown, rhythm, sound, triggerMetronomeBeat]);

  // Space bar compresses (สำหรับเทสต์บนคอม/คีย์บอร์ดเท่านั้น)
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
  const recent = compressions
    .slice(-5)
    .map((c) => c.rate)
    .filter((r): r is number => r !== null);
  const currentRate = recent.length
    ? Math.round(recent.reduce((a, b) => a + b, 0) / recent.length)
    : 0;
  const last = compressions.at(-1) ?? null;

  const elapsedSec = Math.floor(elapsedMs / 1000);
  const remainingSec =
    typeof durationSec === "number" && durationSec > 0
      ? Math.max(0, durationSec - elapsedSec)
      : null;

  return {
    status,
    sensorStatus,
    compressions,
    metrics,
    currentRate,
    last,
    elapsedSec,
    remainingSec,
    countdown,
    start,
    pause,
    reset,
    finish,
    compress,
  };
}