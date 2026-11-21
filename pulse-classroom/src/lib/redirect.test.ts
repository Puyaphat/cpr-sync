import { describe, expect, it } from "vitest";
import { safeRedirect } from "./redirect";
import { feedbackItems } from "./feedback-i18n";
import { computeMetrics, sampleCompressions } from "./cpr";

describe("safeRedirect", () => {
  it("keeps same-site paths", () => expect(safeRedirect("/join?code=123456")).toBe("/join?code=123456"));
  it("rejects absolute and protocol-relative URLs", () => {
    expect(safeRedirect("https://evil.test")).toBeUndefined();
    expect(safeRedirect("//evil.test")).toBeUndefined();
    expect(safeRedirect("/\\evil.test")).toBeUndefined();
    expect(safeRedirect(42)).toBeUndefined();
  });
});

describe("feedbackItems", () => {
  it("returns at least one item per metric group", () => {
    const m = computeMetrics(sampleCompressions(110, 120, 0.9, 5), 110);
    const fb = feedbackItems(m, 110);
    expect(fb.strengths.length + fb.improvements.length).toBe(5);
  });
});
