// Pure CPR scoring logic, types and sample data. No browser or network access here.

export type Rhythm = 100 | 110 | 120;
export const RHYTHMS: Rhythm[] = [100, 110, 120];

/** Guideline depth window in centimetres. */
export const DEPTH_MIN = 5.0;
export const DEPTH_MAX = 6.0;
/** A compression counts as "on rhythm" within this many cpm of the chosen rhythm. */
export const RATE_TOLERANCE = 10;
/** Students below this score are flagged as needing improvement. */
export const NEEDS_IMPROVEMENT_SCORE = 70;

export type Compression = {
  i: number;
  /** Instant rate in compressions per minute (null for the first compression). */
  rate: number | null;
  depth: number;
  handOk: boolean;
  recoilOk: boolean;
};

export type SeriesPoint = { i: number; rate: number | null; depth: number };

export type SessionMetrics = {
  count: number;
  avgRate: number;
  avgDepth: number;
  rateAcc: number;
  depthAcc: number;
  handAcc: number;
  recoilAcc: number;
  correctPct: number;
  consistency: number;
  score: number;
};

export type PracticeSession = SessionMetrics & {
  id: string;
  date: string;
  mode: "individual" | "classroom";
  rhythm: number;
  durationSec: number;
  classroomId?: string | null;
  traineeName?: string;
  series: SeriesPoint[];
};

export function isRateOk(rate: number | null, rhythm: number) {
  return rate !== null && Math.abs(rate - rhythm) <= RATE_TOLERANCE;
}

export function isDepthOk(depth: number) {
  return depth >= DEPTH_MIN && depth <= DEPTH_MAX;
}

export function isCompressionCorrect(c: Compression, rhythm: number) {
  // The first compression has no rate yet; judge it on depth, hand and recoil only.
  const rateOk = c.rate === null ? true : isRateOk(c.rate, rhythm);
  return rateOk && isDepthOk(c.depth) && c.handOk && c.recoilOk;
}

const pct = (n: number, d: number) => (d === 0 ? 0 : Math.round((n / d) * 100));

function stdev(values: number[]) {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const v = values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length;
  return Math.sqrt(v);
}

/** Consistency: 100 when every compression has the same rate, minus 4 points per cpm of spread. */
export function consistencyFromRates(rates: number[]) {
  if (rates.length < 2) return rates.length === 1 ? 100 : 0;
  return Math.max(0, Math.min(100, Math.round(100 - stdev(rates) * 4)));
}

/** Overall score weights: rate 30%, depth 30%, hand 15%, recoil 15%, consistency 10%. */
export function overallScore(m: Omit<SessionMetrics, "score" | "count" | "avgRate" | "avgDepth" | "correctPct">) {
  return Math.round(
    m.rateAcc * 0.3 + m.depthAcc * 0.3 + m.handAcc * 0.15 + m.recoilAcc * 0.15 + m.consistency * 0.1,
  );
}

export function computeMetrics(compressions: Compression[], rhythm: number): SessionMetrics {
  const count = compressions.length;
  if (count === 0) {
    return { count: 0, avgRate: 0, avgDepth: 0, rateAcc: 0, depthAcc: 0, handAcc: 0, recoilAcc: 0, correctPct: 0, consistency: 0, score: 0 };
  }
  const rates = compressions.map((c) => c.rate).filter((r): r is number => r !== null);
  const avgRate = rates.length ? Math.round(rates.reduce((a, b) => a + b, 0) / rates.length) : 0;
  const avgDepth = Math.round((compressions.reduce((a, c) => a + c.depth, 0) / count) * 10) / 10;
  const rateAcc = pct(rates.filter((r) => isRateOk(r, rhythm)).length, rates.length);
  const depthAcc = pct(compressions.filter((c) => isDepthOk(c.depth)).length, count);
  const handAcc = pct(compressions.filter((c) => c.handOk).length, count);
  const recoilAcc = pct(compressions.filter((c) => c.recoilOk).length, count);
  const correctPct = pct(compressions.filter((c) => isCompressionCorrect(c, rhythm)).length, count);
  const consistency = consistencyFromRates(rates);
  const score = overallScore({ rateAcc, depthAcc, handAcc, recoilAcc, consistency });
  return { count, avgRate, avgDepth, rateAcc, depthAcc, handAcc, recoilAcc, correctPct, consistency, score };
}

export function needsImprovement(score: number) {
  return score < NEEDS_IMPROVEMENT_SCORE;
}

export function grade(score: number) {
  if (score >= 90) return { label: "Excellent", tone: "success" as const };
  if (score >= 80) return { label: "Good", tone: "info" as const };
  if (score >= NEEDS_IMPROVEMENT_SCORE) return { label: "Fair", tone: "warning" as const };
  return { label: "Needs improvement", tone: "danger" as const };
}

export function feedback(m: SessionMetrics, rhythm: number) {
  const strengths: string[] = [];
  const improvements: string[] = [];
  if (m.rateAcc >= 80) strengths.push(`Steady rhythm close to ${rhythm} cpm`);
  else if (m.avgRate > rhythm) improvements.push(`Slow down — you averaged ${m.avgRate} cpm vs target ${rhythm}`);
  else improvements.push(`Speed up — you averaged ${m.avgRate} cpm vs target ${rhythm}`);
  if (m.depthAcc >= 80) strengths.push("Compression depth within 5–6 cm");
  else if (m.avgDepth < DEPTH_MIN) improvements.push("Push harder to reach at least 5 cm");
  else improvements.push("Ease off slightly — stay under 6 cm");
  if (m.handAcc >= 90) strengths.push("Hands placed correctly on the lower sternum");
  else improvements.push("Keep the heel of your hand centred on the lower half of the sternum");
  if (m.recoilAcc >= 90) strengths.push("Full chest recoil between compressions");
  else improvements.push("Let the chest fully recoil — don't lean on the chest");
  if (m.consistency >= 80) strengths.push("Very consistent compressions");
  else improvements.push("Keep each compression even — avoid speeding up or slowing down");
  return { strengths, improvements };
}

export function formatDuration(sec: number) {
  return `${Math.floor(sec / 60)}:${Math.floor(sec % 60).toString().padStart(2, "0")}`;
}

/** Downsample a series to at most `max` points for charts. */
export function downsample<T>(items: T[], max = 60): T[] {
  if (items.length <= max) return items;
  const step = items.length / max;
  return Array.from({ length: max }, (_, k) => items[Math.floor(k * step)]!);
}

/** Classroom ranking: highest score first, ties broken by correct %, then name. */
export function rankStudents<T extends { score: number; correctPct?: number; name: string }>(rows: T[]) {
  return [...rows].sort(
    (a, b) => b.score - a.score || (b.correctPct ?? 0) - (a.correctPct ?? 0) || a.name.localeCompare(b.name),
  );
}

// ---- Sample data (deterministic, used only for clearly-labelled demo views) ----

function seeded(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export function sampleCompressions(rhythm: number, n: number, skill: number, seed: number): Compression[] {
  const rnd = seeded(seed);
  return Array.from({ length: n }, (_, i) => ({
    i: i + 1,
    rate: i === 0 ? null : Math.round(rhythm + (rnd() - 0.5) * (40 - skill * 30)),
    depth: Math.round((5.5 + (rnd() - 0.5) * (2.2 - skill * 1.4) - (1 - skill) * 0.4) * 10) / 10,
    handOk: rnd() < 0.75 + skill * 0.24,
    recoilOk: rnd() < 0.7 + skill * 0.28,
  }));
}

export function sampleSessions(count = 6): PracticeSession[] {
  const rhythms: Rhythm[] = [110, 100, 120, 110, 110, 120];
  const base = Date.UTC(2026, 9, 1);
  return Array.from({ length: count }, (_, k) => {
    const rhythm = rhythms[k % rhythms.length]!;
    const skill = 0.45 + k * 0.08;
    const comps = sampleCompressions(rhythm, 120, Math.min(skill, 0.95), 11 + k * 7);
    const m = computeMetrics(comps, rhythm);
    return {
      ...m,
      id: `sample-${k}`,
      date: new Date(base + k * 4 * 86400000).toISOString(),
      mode: k % 2 ? "classroom" : "individual",
      rhythm,
      durationSec: 65,
      series: comps.map((c) => ({ i: c.i, rate: c.rate, depth: c.depth })),
    } satisfies PracticeSession;
  }).reverse();
}
