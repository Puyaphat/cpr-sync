import { DEPTH_MIN, type SessionMetrics } from "./cpr";
import type { TKey } from "./i18n";

export type FeedbackItem = { key: TKey; params?: Record<string, string | number> };

/** Same rules as `feedback()` in cpr.ts, but returns translation keys so the text follows the chosen language. */
export function feedbackItems(m: SessionMetrics, rhythm: number): { strengths: FeedbackItem[]; improvements: FeedbackItem[] } {
  const strengths: FeedbackItem[] = [];
  const improvements: FeedbackItem[] = [];
  if (m.rateAcc >= 80) strengths.push({ key: "fb.strength.rate", params: { rhythm } });
  else if (m.avgRate > rhythm) improvements.push({ key: "fb.improve.slow", params: { avg: m.avgRate, rhythm } });
  else improvements.push({ key: "fb.improve.fast", params: { avg: m.avgRate, rhythm } });
  if (m.depthAcc >= 80) strengths.push({ key: "fb.strength.depth" });
  else if (m.avgDepth < DEPTH_MIN) improvements.push({ key: "fb.improve.push" });
  else improvements.push({ key: "fb.improve.ease" });
  if (m.handAcc >= 90) strengths.push({ key: "fb.strength.hand" });
  else improvements.push({ key: "fb.improve.hand" });
  if (m.recoilAcc >= 90) strengths.push({ key: "fb.strength.recoil" });
  else improvements.push({ key: "fb.improve.recoil" });
  if (m.consistency >= 80) strengths.push({ key: "fb.strength.consistency" });
  else improvements.push({ key: "fb.improve.consistency" });
  return { strengths, improvements };
}
