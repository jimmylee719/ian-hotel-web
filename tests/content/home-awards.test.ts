import { describe, expect, it } from "vitest";
import { formatScore, HOME_AWARDS } from "@/lib/content/reviews";

describe("HOME_AWARDS", () => {
  it("shows Hostelworld, Agoda and Booking.com", () => {
    expect(HOME_AWARDS.map((a) => a.platform).sort()).toEqual(["Agoda", "Booking.com", "Hostelworld"]);
  });

  it("records when each rating was checked, as YYYY-MM-DD or null, never in the future", () => {
    const today = new Date().toISOString().slice(0, 10);
    for (const a of HOME_AWARDS) {
      expect(a, a.platform).toHaveProperty("checkedAt");
      if (a.checkedAt === null) continue;
      expect(a.checkedAt, a.platform).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Number.isNaN(Date.parse(a.checkedAt)), a.platform).toBe(false);
      expect(a.checkedAt <= today, a.platform).toBe(true);
    }
  });

  it("keeps every score within its scale", () => {
    for (const a of HOME_AWARDS) {
      if (a.score === null) continue;
      expect(a.score, a.platform).toBeGreaterThan(0);
      expect(a.score, a.platform).toBeLessThanOrEqual(a.scale!);
    }
  });
});

describe("formatScore", () => {
  it("always shows one decimal", () => {
    expect(formatScore(9)).toBe("9.0");
    expect(formatScore(9.8)).toBe("9.8");
    expect(formatScore(4.7)).toBe("4.7");
  });
});
