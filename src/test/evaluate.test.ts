import { describe, expect, it } from "vitest";

import {
  buildCsv,
  classify,
  parseRows,
  summarize,
  type EvaluatedRow,
  type ParsedRow,
} from "@/lib/evaluate";

function baseRow(overrides: Partial<ParsedRow> = {}): ParsedRow {
  return {
    line: 1,
    topicRaw: "fractions",
    studentAnswer: "1/4",
    explanation: "I cancel the matching 6.",
    expectedRuleRaw: "F_CANCEL",
    topicId: "fractions",
    expectedRule: "F_CANCEL",
    problem: null,
    ...overrides,
  };
}

describe("parseRows", () => {
  it("ignores blank lines, comments, and a header row", () => {
    const rows = parseRows(
      ["topic, student_answer, explanation, expected_rule", "", "# note", "fractions, 1/4, cancel the 6, F_CANCEL"].join(
        "\n",
      ),
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.topicId).toBe("fractions");
    expect(rows[0]?.expectedRule).toBe("F_CANCEL");
  });

  it("reads a quoted field that contains a comma", () => {
    const rows = parseRows('fractions, 1/4, "First I saw the 6, then cancelled it.", F_CANCEL');
    expect(rows[0]?.explanation).toBe("First I saw the 6, then cancelled it.");
    expect(rows[0]?.problem).toBeNull();
  });

  it("flags unknown topics, unknown rules, and cross-topic rules", () => {
    const rows = parseRows(
      [
        "history, 1/4, cancel, F_CANCEL",
        "fractions, 1/4, cancel, NOT_A_RULE",
        "fractions, 1/4, cancel, D_LONGER",
        "fractions, 1/4",
      ].join("\n"),
    );
    expect(rows[0]?.problem).toMatch(/Unknown topic/);
    expect(rows[1]?.problem).toMatch(/Unknown expected_rule/);
    expect(rows[2]?.problem).toMatch(/not a fractions rule/);
    expect(rows[3]?.problem).toMatch(/Needs 4 fields/);
  });
});

describe("classify", () => {
  it("maps the matcher verdict to a row outcome", () => {
    expect(classify({ kind: "matched", ruleId: "F_CANCEL" }, "F_CANCEL")).toBe("correct");
    expect(classify({ kind: "matched", ruleId: "F_SOUND" }, "F_CANCEL")).toBe("wrong-rule");
    expect(classify({ kind: "unclear" }, "F_CANCEL")).toBe("unclear");
    expect(classify({ kind: "error", message: "boom" }, "F_CANCEL")).toBe("error");
  });
});

describe("summarize", () => {
  it("counts correct, wrong rule, UNCLEAR, and keeps errors separate", () => {
    const rows: EvaluatedRow[] = [
      { ...baseRow({ line: 1 }), matcher: { kind: "matched", ruleId: "F_CANCEL" }, baseline: { kind: "ok", sound: false }, status: "correct", error: null },
      { ...baseRow({ line: 2 }), matcher: { kind: "matched", ruleId: "F_SOUND" }, baseline: { kind: "ok", sound: true }, status: "wrong-rule", error: null },
      { ...baseRow({ line: 3 }), matcher: { kind: "unclear" }, baseline: { kind: "error", message: "down" }, status: "unclear", error: null },
      { ...baseRow({ line: 4, problem: "Unknown topic.", topicId: null, expectedRule: null }), matcher: { kind: "skipped" }, baseline: { kind: "skipped" }, status: "error", error: "Unknown topic." },
    ];

    const summary = summarize(rows);
    expect(summary.total).toBe(4);
    expect(summary.graded).toBe(3);
    expect(summary.correct).toBe(1);
    expect(summary.wrongRule).toBe(1);
    expect(summary.unclear).toBe(1);
    expect(summary.errored).toBe(1);
    // One parse error plus one baseline error.
    expect(summary.errors).toHaveLength(2);
    expect(summary.baseline.unavailable).toBe(1);
  });

  it("compares matcher and baseline on sound versus flawed rows", () => {
    const rows: EvaluatedRow[] = [
      // Sound rule, matcher right, baseline also right (says sound).
      { ...baseRow({ line: 1, expectedRule: "F_SOUND", expectedRuleRaw: "F_SOUND" }), matcher: { kind: "matched", ruleId: "F_SOUND" }, baseline: { kind: "ok", sound: true }, status: "correct", error: null },
      // Flawed rule, matcher right, baseline wrong (says sound on a shortcut).
      { ...baseRow({ line: 2 }), matcher: { kind: "matched", ruleId: "F_CANCEL" }, baseline: { kind: "ok", sound: true }, status: "correct", error: null },
    ];

    const summary = summarize(rows);
    expect(summary.sound.total).toBe(1);
    expect(summary.sound.matcherCorrect).toBe(1);
    expect(summary.sound.baselineCorrect).toBe(1);
    expect(summary.flawed.total).toBe(1);
    expect(summary.flawed.matcherCorrect).toBe(1);
    expect(summary.flawed.baselineCorrect).toBe(0);
    expect(summary.baseline.correct).toBe(1);
    expect(summary.baseline.incorrect).toBe(1);
  });
});

describe("buildCsv", () => {
  it("writes a header and escapes commas and quotes", () => {
    const rows: EvaluatedRow[] = [
      {
        ...baseRow({ explanation: 'He said "cancel", then stopped.' }),
        matcher: { kind: "matched", ruleId: "F_CANCEL" },
        baseline: { kind: "ok", sound: false },
        status: "correct",
        error: null,
      },
    ];
    const csv = buildCsv(rows);
    const [header, first] = csv.split("\n");
    expect(header).toBe(
      "row,topic,student_answer,explanation,expected_rule,expected_kind,matcher_outcome,matcher_rule,baseline_sound,baseline_correct,status,error",
    );
    expect(first).toContain('"He said ""cancel"", then stopped."');
    expect(first).toContain("correct");
  });
});
