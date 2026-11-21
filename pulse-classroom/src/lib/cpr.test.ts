import { describe, expect, it } from "vitest";
import {
  computeMetrics,
  consistencyFromRates,
  isCompressionCorrect,
  isDepthOk,
  isRateOk,
  needsImprovement,
  overallScore,
  rankStudents,
  type Compression,
} from "./cpr";

const c = (rate: number | null, depth: number, handOk = true, recoilOk = true, i = 1): Compression => ({
  i,
  rate,
  depth,
  handOk,
  recoilOk,
});

describe("CPR scoring rules", () => {
  it("accepts a rate within 10 cpm of the selected rhythm", () => {
    expect(isRateOk(120, 110)).toBe(true);
    expect(isRateOk(100, 110)).toBe(true);
    expect(isRateOk(121, 110)).toBe(false);
    expect(isRateOk(null, 110)).toBe(false);
  });

  it("accepts depth only between 5 and 6 cm", () => {
    expect(isDepthOk(5.0)).toBe(true);
    expect(isDepthOk(6.0)).toBe(true);
    expect(isDepthOk(4.9)).toBe(false);
    expect(isDepthOk(6.1)).toBe(false);
  });

  it("requires rate, depth, hand position and recoil for a correct compression", () => {
    expect(isCompressionCorrect(c(110, 5.5), 110)).toBe(true);
    expect(isCompressionCorrect(c(110, 5.5, false), 110)).toBe(false);
    expect(isCompressionCorrect(c(110, 5.5, true, false), 110)).toBe(false);
    expect(isCompressionCorrect(c(140, 5.5), 110)).toBe(false);
  });

  it("weights the overall score 30/30/15/15/10", () => {
    expect(overallScore({ rateAcc: 100, depthAcc: 0, handAcc: 0, recoilAcc: 0, consistency: 0 })).toBe(30);
    expect(overallScore({ rateAcc: 0, depthAcc: 0, handAcc: 100, recoilAcc: 0, consistency: 0 })).toBe(15);
    expect(overallScore({ rateAcc: 0, depthAcc: 0, handAcc: 0, recoilAcc: 0, consistency: 100 })).toBe(10);
  });

  it("gives full marks for perfect compressions at the chosen rhythm", () => {
    const comps = [c(null, 5.5, true, true, 1), c(110, 5.5, true, true, 2), c(110, 5.6, true, true, 3)];
    const m = computeMetrics(comps, 110);
    expect(m.count).toBe(3);
    expect(m.avgRate).toBe(110);
    expect(m.correctPct).toBe(100);
    expect(m.score).toBe(100);
  });

  it("drops consistency by 4 points per cpm of spread", () => {
    expect(consistencyFromRates([110, 110, 110])).toBe(100);
    expect(consistencyFromRates([105, 115])).toBe(80);
  });

  it("flags students scoring under 70 as needing improvement", () => {
    expect(needsImprovement(69)).toBe(true);
    expect(needsImprovement(70)).toBe(false);
  });

  it("ranks students by score, then correct percentage", () => {
    const ranked = rankStudents([
      { name: "A", score: 80, correctPct: 70 },
      { name: "B", score: 92, correctPct: 60 },
      { name: "C", score: 80, correctPct: 90 },
    ]);
    expect(ranked.map((r) => r.name)).toEqual(["B", "C", "A"]);
  });
});
