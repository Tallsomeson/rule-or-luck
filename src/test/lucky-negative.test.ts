import { describe, expect, it } from "vitest";
import { applyRule, breakMap, correctAnswer } from "@/lib/lucky-rules";

const subtraction = (a: number, b: number) => ({ topic: "negative", a, b }) as const;

function entryFor(a: number, b: number) {
  const entry = breakMap("N_ALWAYS_POSITIVE").find(
    (item) => item.problem.topic === "negative" && item.problem.a === a && item.problem.b === b,
  );
  expect(entry).toBeDefined();
  return entry!;
}

describe("Negative-number rules", () => {
  it("N_ALWAYS_POSITIVE -3 - (-5) gives 2 and works", () => {
    expect(applyRule("N_ALWAYS_POSITIVE", subtraction(-3, -5))).toBe(2);
    expect(correctAnswer(subtraction(-3, -5))).toBe(2);
    expect(entryFor(-3, -5).status).toBe("works");
  });

  it("N_ALWAYS_POSITIVE -5 - (-3) gives 2 and fails", () => {
    expect(applyRule("N_ALWAYS_POSITIVE", subtraction(-5, -3))).toBe(2);
    expect(correctAnswer(subtraction(-5, -3))).toBe(-2);
    expect(entryFor(-5, -3).status).toBe("fails");
  });

  it("N_ALWAYS_POSITIVE does not apply unless both numbers are negative", () => {
    expect(applyRule("N_ALWAYS_POSITIVE", subtraction(-3, 5))).toBeNull();
    expect(applyRule("N_ALWAYS_POSITIVE", subtraction(3, -5))).toBeNull();
  });

  it("N_SOUND has zero fails in its fixed 100-problem map", () => {
    const map = breakMap("N_SOUND");
    expect(map).toHaveLength(100);
    expect(map.filter((entry) => entry.status === "fails")).toHaveLength(0);
    expect(map.every((entry) => entry.status === "works")).toBe(true);
  });

  it("both flawed subtraction maps contain works and fails and stay in range", () => {
    for (const ruleId of ["N_ALWAYS_POSITIVE", "N_IGNORE_SIGNS"] as const) {
      const map = breakMap(ruleId);
      expect(map).toHaveLength(100);
      expect(map.some((entry) => entry.status === "works")).toBe(true);
      expect(map.some((entry) => entry.status === "fails")).toBe(true);
      expect(breakMap(ruleId)).toEqual(map);
      for (const entry of map) {
        expect(entry.problem.topic).toBe("negative");
        if (entry.problem.topic === "negative") {
          expect(entry.problem.a).toBeGreaterThanOrEqual(-9);
          expect(entry.problem.a).toBeLessThanOrEqual(9);
          expect(entry.problem.b).toBeGreaterThanOrEqual(-9);
          expect(entry.problem.b).toBeLessThanOrEqual(9);
        }
      }
    }
  });
});
