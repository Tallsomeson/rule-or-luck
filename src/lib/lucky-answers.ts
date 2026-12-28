import type { Answer, Problem } from "./lucky-rules";

export type AnswerComparison = "match" | "mismatch" | "unparseable";

export function parseDecimalScaled(raw: string): number | null {
  const text = raw.trim();
  const withPoint = /^0*\.(\d+)$/.exec(text);
  if (withPoint) {
    const fraction = withPoint[1] ?? "";
    if (fraction.length === 0 || fraction.length > 3) return null;
    return Number(fraction) * 10 ** (3 - fraction.length);
  }
  if (!/^\d+$/.test(text)) return null;
  return Number(text) * 10 ** 3;
}

/** Compare the student's typed answer with an engine answer for the same problem. */
export function compareAnswer(
  problem: Problem,
  expected: Answer | null,
  raw: string,
): AnswerComparison {
  if (expected === null || !raw.trim()) return "unparseable";

  if (problem.topic === "fractions") {
    const match = raw.trim().match(/^(\d+)\s*\/\s*(\d+)$/);
    if (!match) return "unparseable";
    const numerator = Number(match[1]);
    const denominator = Number(match[2]);
    if (denominator === 0) return "mismatch";
    if (typeof expected !== "object") return "unparseable";
    return numerator * expected.denominator === expected.numerator * denominator
      ? "match"
      : "mismatch";
  }

  if (problem.topic === "negative") {
    if (!/^-?\d+$/.test(raw.trim())) return "unparseable";
    if (typeof expected !== "number") return "unparseable";
    return Number(raw.trim()) === expected ? "match" : "mismatch";
  }

  const scaled = parseDecimalScaled(raw);
  if (scaled === null) return "unparseable";
  if (expected !== "left" && expected !== "right") return "unparseable";
  const expectedScaled =
    expected === "left"
      ? problem.left * 10 ** (3 - problem.leftPlaces)
      : problem.right * 10 ** (3 - problem.rightPlaces);
  return scaled === expectedScaled ? "match" : "mismatch";
}
