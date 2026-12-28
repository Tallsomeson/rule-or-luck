import { describe, expect, it } from "vitest";
import { applyRule, breakMap, correctAnswer } from "@/lib/lucky-rules";

const fraction = (numerator: number, denominator: number) =>
  ({ topic: "fractions", numerator, denominator }) as const;

function entryFor(numerator: number, denominator: number) {
  const entry = breakMap("F_CANCEL").find(
    (item) =>
      item.problem.topic === "fractions" &&
      item.problem.numerator === numerator &&
      item.problem.denominator === denominator,
  );
  expect(entry).toBeDefined();
  return entry!;
}

describe("Fraction rules", () => {
  it("F_CANCEL 16/64 gives 1/4 and works", () => {
    expect(applyRule("F_CANCEL", fraction(16, 64))).toEqual({ numerator: 1, denominator: 4 });
    expect(correctAnswer(fraction(16, 64))).toEqual({ numerator: 1, denominator: 4 });
    expect(entryFor(16, 64).status).toBe("works");
  });

  it("F_CANCEL 12/24 gives 1/4 and fails", () => {
    expect(applyRule("F_CANCEL", fraction(12, 24))).toEqual({ numerator: 1, denominator: 4 });
    expect(correctAnswer(fraction(12, 24))).toEqual({ numerator: 1, denominator: 2 });
    expect(entryFor(12, 24).status).toBe("fails");
  });

  it("F_CANCEL 15/25 gives 1/2 and fails", () => {
    expect(applyRule("F_CANCEL", fraction(15, 25))).toEqual({ numerator: 1, denominator: 2 });
    expect(correctAnswer(fraction(15, 25))).toEqual({ numerator: 3, denominator: 5 });
    expect(entryFor(15, 25).status).toBe("fails");
  });

  it("uses the required cancellation order and marks zero denominators as failures", () => {
    expect(applyRule("F_CANCEL", fraction(12, 20))).toEqual({ numerator: 1, denominator: 0 });
    expect(entryFor(12, 20).status).toBe("fails");
    expect(applyRule("F_CANCEL", fraction(12, 34))).toBeNull();
  });

  it("F_SOUND has zero fails in its fixed 100-problem map", () => {
    const map = breakMap("F_SOUND");
    expect(map).toHaveLength(100);
    expect(map.filter((entry) => entry.status === "fails")).toHaveLength(0);
    expect(map.every((entry) => entry.status === "works")).toBe(true);
  });

  it("F_CANCEL has works and fails, and every fraction map is repeatable", () => {
    const map = breakMap("F_CANCEL");
    expect(map).toHaveLength(100);
    expect(map.some((entry) => entry.status === "works")).toBe(true);
    expect(map.some((entry) => entry.status === "fails")).toBe(true);
    expect(breakMap("F_CANCEL")).toEqual(map);
  });
});
