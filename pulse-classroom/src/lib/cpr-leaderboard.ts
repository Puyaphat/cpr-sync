import type { Compression } from "@/lib/cpr";

export interface ParticipantSubmission {
  participantId: string;
  name: string;
  rhythmTarget: number;
  durationSec: number;
  compressions: Compression[];
  finishedAt: number;
}

export interface RankedParticipant {
  rank: 1 | 2 | 3;
  participantId: string;
  name: string;
  consistencyScore: number; // 0 - 100 (ยิ่งสูงยิ่งสม่ำเสมอ)
  totalCompressions: number;
  avgRate: number;
}

export function computeConsistencyScore(
  compressions: Compression[],
  rhythmTarget: number,
): number {
  const validRates = compressions
    .map((c) => c.rate)
    .filter((r): r is number => typeof r === "number" && r > 0);

  if (compressions.length < 5 || validRates.length === 0) {
    return 0;
  }

  const target = Math.max(40, Math.min(200, rhythmTarget));
  const avgDiff =
    validRates.reduce((sum, rate) => sum + Math.abs(rate - target), 0) / validRates.length;

  const score = Math.max(0, Math.min(100, 100 - (avgDiff / 35) * 100));
  return Math.round(score * 10) / 10;
}

export function buildTopThreeLeaderboard(
  submissions: ParticipantSubmission[],
): RankedParticipant[] {
  const latestByUser = new Map<string, ParticipantSubmission>();
  for (const item of submissions) {
    latestByUser.set(item.participantId, item);
  }

  return Array.from(latestByUser.values())
    .map((sub) => {
      const rates = sub.compressions
        .map((c) => c.rate)
        .filter((r): r is number => typeof r === "number" && r > 0);
      const avgRate = rates.length
        ? Math.round(rates.reduce((a, b) => a + b, 0) / rates.length)
        : 0;
      const consistencyScore = computeConsistencyScore(sub.compressions, sub.rhythmTarget);

      return {
        participantId: sub.participantId,
        name: sub.name,
        consistencyScore,
        totalCompressions: sub.compressions.length,
        avgRate,
      };
    })
    .sort((a, b) => {
      if (b.consistencyScore !== a.consistencyScore) {
        return b.consistencyScore - a.consistencyScore;
      }
      return b.totalCompressions - a.totalCompressions;
    })
    .slice(0, 3)
    .map((entry, idx) => ({
      ...entry,
      rank: (idx + 1) as 1 | 2 | 3,
    }));
}