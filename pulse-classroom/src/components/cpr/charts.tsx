import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { DEPTH_MAX, DEPTH_MIN, RATE_TOLERANCE, downsample, needsImprovement, type PracticeSession, type SeriesPoint } from "@/lib/cpr";

const axis = { fontSize: 11, fill: "var(--muted-foreground)" };
const tooltipStyle = {
  contentStyle: {
    background: "var(--popover)",
    border: "1px solid var(--border)",
    borderRadius: 12,
    fontSize: 12,
    color: "var(--popover-foreground)",
  },
  labelStyle: { color: "var(--muted-foreground)" },
};

function Frame({ height = 180, children }: { height?: number | undefined; children: React.ReactElement }) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  );
}

/** Compression rate vs the target rhythm band. */
export function RateChart({ series, rhythm, height }: { series: SeriesPoint[]; rhythm: number; height?: number | undefined }) {
  const data = downsample(series.filter((p) => p.rate !== null), 80);
  return (
    <Frame height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <ReferenceArea y1={rhythm - RATE_TOLERANCE} y2={rhythm + RATE_TOLERANCE} fill="var(--success)" fillOpacity={0.12} />
        <ReferenceLine y={rhythm} stroke="var(--success)" strokeDasharray="4 4" />
        <XAxis dataKey="i" tick={axis} tickLine={false} axisLine={false} />
        <YAxis domain={[60, 160]} tick={axis} tickLine={false} axisLine={false} />
        <Tooltip {...tooltipStyle} formatter={(v) => [`${v} cpm`, "Rate"]} labelFormatter={(l) => `Compression #${l}`} />
        <Line type="monotone" dataKey="rate" stroke="var(--chart-1)" strokeWidth={2.5} dot={false} isAnimationActive={false} />
      </LineChart>
    </Frame>
  );
}

/** Compression depth vs the 5–6 cm guideline window. */
export function DepthChart({ series, height }: { series: SeriesPoint[]; height?: number | undefined }) {
  const data = downsample(series, 80);
  return (
    <Frame height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <defs>
          <linearGradient id="depthFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-5)" stopOpacity={0.45} />
            <stop offset="100%" stopColor="var(--chart-5)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <ReferenceArea y1={DEPTH_MIN} y2={DEPTH_MAX} fill="var(--success)" fillOpacity={0.12} />
        <XAxis dataKey="i" tick={axis} tickLine={false} axisLine={false} />
        <YAxis domain={[3, 7.5]} tick={axis} tickLine={false} axisLine={false} />
        <Tooltip {...tooltipStyle} formatter={(v) => [`${v} cm`, "Depth"]} labelFormatter={(l) => `Compression #${l}`} />
        <Area type="monotone" dataKey="depth" stroke="var(--chart-5)" strokeWidth={2} fill="url(#depthFill)" isAnimationActive={false} />
      </AreaChart>
    </Frame>
  );
}

/** Consistency: how far each 10-compression window's average rate drifts from the target. */
export function ConsistencyChart({ series, rhythm, height = 160 }: { series: SeriesPoint[]; rhythm: number; height?: number | undefined }) {
  const rates = series.map((p) => p.rate).filter((r): r is number => r !== null);
  const data: { block: string; drift: number }[] = [];
  for (let k = 0; k < rates.length; k += 10) {
    const chunk = rates.slice(k, k + 10);
    const avg = chunk.reduce((a, b) => a + b, 0) / chunk.length;
    data.push({ block: `${k + 1}-${k + chunk.length}`, drift: Math.round(avg - rhythm) });
  }
  return (
    <Frame height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <ReferenceLine y={0} stroke="var(--muted-foreground)" />
        <XAxis dataKey="block" tick={axis} tickLine={false} axisLine={false} />
        <YAxis tick={axis} tickLine={false} axisLine={false} />
        <Tooltip {...tooltipStyle} formatter={(v) => [`${Number(v) > 0 ? "+" : ""}${v} cpm`, "Drift from target"]} />
        <Bar dataKey="drift" radius={[6, 6, 6, 6]} isAnimationActive={false}>
          {data.map((d) => (
            <Cell key={d.block} fill={Math.abs(d.drift) <= RATE_TOLERANCE ? "var(--success)" : "var(--warning)"} />
          ))}
        </Bar>
      </BarChart>
    </Frame>
  );
}

/** Score progress across sessions (oldest → newest). */
export function ProgressChart({ sessions, height = 180 }: { sessions: PracticeSession[]; height?: number | undefined }) {
  const data = [...sessions]
    .reverse()
    .map((s, k) => ({ n: k + 1, score: s.score, correct: s.correctPct, date: new Date(s.date).toLocaleDateString() }));
  return (
    <Frame height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="n" tick={axis} tickLine={false} axisLine={false} />
        <YAxis domain={[0, 100]} tick={axis} tickLine={false} axisLine={false} />
        <Tooltip {...tooltipStyle} labelFormatter={(_, p) => (p?.[0]?.payload as { date?: string })?.date ?? ""} />
        <Line type="monotone" dataKey="score" name="Score" stroke="var(--chart-1)" strokeWidth={2.5} dot={{ r: 3 }} />
        <Line type="monotone" dataKey="correct" name="Correct %" stroke="var(--chart-2)" strokeWidth={2} dot={false} strokeDasharray="5 4" />
      </LineChart>
    </Frame>
  );
}

export type StudentBar = { name: string; score: number; rate: number; depth: number };

/** Classroom comparison of student scores; students needing improvement in red. */
export function ClassScoreChart({ students, height = 220 }: { students: StudentBar[]; height?: number | undefined }) {
  const data = students.map((s) => ({ ...s, short: s.name.split(" ")[0] }));
  return (
    <Frame height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="short" tick={axis} tickLine={false} axisLine={false} interval={0} />
        <YAxis domain={[0, 100]} tick={axis} tickLine={false} axisLine={false} />
        <Tooltip {...tooltipStyle} formatter={(v, n) => [v, n === "score" ? "Score" : n]} labelFormatter={(_, p) => (p?.[0]?.payload as StudentBar)?.name ?? ""} />
        <ReferenceLine y={70} stroke="var(--danger)" strokeDasharray="4 4" />
        <Bar dataKey="score" radius={[8, 8, 0, 0]} isAnimationActive={false}>
          {data.map((d) => (
            <Cell key={d.name} fill={needsImprovement(d.score) ? "var(--danger)" : "var(--chart-1)"} />
          ))}
        </Bar>
      </BarChart>
    </Frame>
  );
}

/** Per-student average rate vs target rhythm. */
export function ClassRateChart({ students, rhythm, height = 200 }: { students: StudentBar[]; rhythm: number; height?: number | undefined }) {
  const data = students.map((s) => ({ ...s, short: s.name.split(" ")[0] }));
  return (
    <Frame height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <ReferenceArea y1={rhythm - RATE_TOLERANCE} y2={rhythm + RATE_TOLERANCE} fill="var(--success)" fillOpacity={0.12} />
        <XAxis dataKey="short" tick={axis} tickLine={false} axisLine={false} interval={0} />
        <YAxis domain={[60, 160]} tick={axis} tickLine={false} axisLine={false} />
        <Tooltip {...tooltipStyle} formatter={(v) => [`${v} cpm`, "Avg rate"]} labelFormatter={(_, p) => (p?.[0]?.payload as StudentBar)?.name ?? ""} />
        <Bar dataKey="rate" radius={[8, 8, 0, 0]} fill="var(--chart-5)" isAnimationActive={false} />
      </BarChart>
    </Frame>
  );
}

/** Historical classroom average score per session. */
export function ClassHistoryChart({ points, height = 180 }: { points: { label: string; avg: number }[]; height?: number | undefined }) {
  return (
    <Frame height={height}>
      <AreaChart data={points} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <defs>
          <linearGradient id="histFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.35} />
            <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} />
        <YAxis domain={[0, 100]} tick={axis} tickLine={false} axisLine={false} />
        <Tooltip {...tooltipStyle} formatter={(v) => [v, "Class average"]} />
        <Area type="monotone" dataKey="avg" stroke="var(--chart-1)" strokeWidth={2.5} fill="url(#histFill)" />
      </AreaChart>
    </Frame>
  );
}