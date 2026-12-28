import { describe, expect, it } from "vitest";
import { applyRule, breakMap, correctAnswer, formatDecimal } from "@/lib/lucky-rules";

const decimal = (left: number, leftPlaces: number, right: number, rightPlaces: number) =>
  ({ topic: "decimals", left, leftPlaces, right, rightPlaces }) as const;

function entryFor(
  ruleId: "D_LONGER" | "D_SHORTER",
  left: number,
  leftPlaces: number,
  right: number,
  rightPlaces: number,
) {
  const entry = breakMap(ruleId).find(
    (item) =>
      item.problem.topic === "decimals" &&
      item.problem.left === left &&
      item.problem.leftPlaces === leftPlaces &&
      item.problem.right === right &&
      item.problem.rightPlaces === rightPlaces,
  );
  expect(entry).toBeDefined();
  return entry!;
}

describe("Decimal rules", () => {
  it("D_LONGER 0.625 vs 0.5 chooses 0.625 and works", () => {
    const problem = decimal(625, 3, 5, 1);
    expect(applyRule("D_LONGER", problem)).toBe("left");
    expect(correctAnswer(problem)).toBe("left");
    expect(entryFor("D_LONGER", 625, 3, 5, 1).status).toBe("works");
  });

  it("D_LONGER 0.45 vs 0.6 chooses 0.45 and fails", () => {
    const problem = decimal(45, 2, 6, 1);
    expect(applyRule("D_LONGER", problem)).toBe("left");
    expect(correctAnswer(problem)).toBe("right");
    expect(entryFor("D_LONGER", 45, 2, 6, 1).status).toBe("fails");
  });

  it("D_SHORTER 0.4 vs 0.35 chooses 0.4 and works", () => {
    const problem = decimal(4, 1, 35, 2);
    expect(applyRule("D_SHORTER", problem)).toBe("left");
    expect(correctAnswer(problem)).toBe("left");
    expect(entryFor("D_SHORTER", 4, 1, 35, 2).status).toBe("works");
  });

  it("D_SHORTER 0.75 vs 0.6 chooses 0.6 and fails", () => {
    const problem = decimal(75, 2, 6, 1);
    expect(applyRule("D_SHORTER", problem)).toBe("right");
    expect(correctAnswer(problem)).toBe("left");
    expect(entryFor("D_SHORTER", 75, 2, 6, 1).status).toBe("fails");
  });

  it("D_SOUND has zero fails and all decimal maps are fixed and repeatable", () => {
    const sound = breakMap("D_SOUND");
    expect(sound).toHaveLength(100);
    expect(sound.filter((entry) => entry.status === "fails")).toHaveLength(0);
    expect(sound.every((entry) => entry.status === "works")).toBe(true);
    for (const ruleId of ["D_LONGER", "D_SHORTER"] as const) {
      const map = breakMap(ruleId);
      expect(map).toHaveLength(100);
      expect(map.some((entry) => entry.status === "works")).toBe(true);
      expect(map.some((entry) => entry.status === "fails")).toBe(true);
      expect(breakMap(ruleId)).toEqual(map);
    }
  });

  it("uses integer scaled values and 1–3 places for unequal numbers", () => {
    expect(formatDecimal(5, 2)).toBe("0.05");
    for (const entry of breakMap("D_SOUND")) {
      expect(entry.problem.topic).toBe("decimals");
      if (entry.problem.topic === "decimals") {
        const problem = entry.problem;
        expect(Number.isInteger(problem.left)).toBe(true);
        expect(Number.isInteger(problem.right)).toBe(true);
        expect(problem.leftPlaces).toBeGreaterThanOrEqual(1);
        expect(problem.leftPlaces).toBeLessThanOrEqual(3);
        expect(problem.rightPlaces).toBeGreaterThanOrEqual(1);
        expect(problem.rightPlaces).toBeLessThanOrEqual(3);
        expect(problem.left * 10 ** (3 - problem.leftPlaces)).not.toBe(
          problem.right * 10 ** (3 - problem.rightPlaces),
        );
      }
    }
  });
});
