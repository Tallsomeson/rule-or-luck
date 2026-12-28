import { RULES, type RuleKind, type TopicId } from "./lucky-content";
import { RULE_IDS, type RuleId } from "./lucky-rules";

/** Outcome of one pasted row after the matcher and the baseline have run. */
export type RowStatus = "correct" | "wrong-rule" | "unclear" | "error";

export type MatcherOutcome =
  | { kind: "matched"; ruleId: RuleId }
  | { kind: "unclear" }
  | { kind: "error"; message: string }
  | { kind: "skipped" };

export type BaselineOutcome =
  | { kind: "ok"; sound: boolean }
  | { kind: "error"; message: string }
  | { kind: "skipped" };

export type ParsedRow = {
  /** 1-based position among the pasted rows. */
  line: number;
  topicRaw: string;
  studentAnswer: string;
  explanation: string;
  expectedRuleRaw: string;
  topicId: TopicId | null;
  expectedRule: RuleId | null;
  /** Set when the row cannot be graded at all (bad topic, missing field, unknown rule). */
  problem: string | null;
};

export type EvaluatedRow = ParsedRow & {
  matcher: MatcherOutcome;
  baseline: BaselineOutcome;
  status: RowStatus;
  error: string | null;
};

const HEADER = ["topic", "student_answer", "explanation", "expected_rule"];

const TOPIC_ALIASES: Record<string, TopicId> = {
  fraction: "fractions",
  fractions: "fractions",
  negative: "negative",
  negatives: "negative",
  "negative numbers": "negative",
  decimal: "decimals",
  decimals: "decimals",
};

const RULE_KIND = new Map<RuleId, RuleKind>();
for (const list of Object.values(RULES)) {
  for (const rule of list) RULE_KIND.set(rule.id, rule.kind);
}

export function ruleKind(ruleId: RuleId): RuleKind | null {
  return RULE_KIND.get(ruleId) ?? null;
}

export function isRuleId(value: string): value is RuleId {
  return (RULE_IDS as readonly string[]).includes(value);
}

function ruleBelongsToTopic(ruleId: RuleId, topicId: TopicId): boolean {
  return RULES[topicId].some((rule) => rule.id === ruleId);
}

/** Split one line on tabs when present, otherwise on commas, honouring quotes. */
function splitFields(line: string): string[] {
  if (line.includes("\t")) return line.split("\t").map((part) => part.trim());

  const fields: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (inQuotes) {
      if (char === '"') {
        if (line[index + 1] === '"') {
          current += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      fields.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  fields.push(current);
  return fields.map((part) => part.trim());
}

function isHeaderRow(fields: string[]): boolean {
  if (fields.length < HEADER.length) return false;
  return HEADER.every((name, index) => (fields[index] ?? "").toLowerCase() === name);
}

/**
 * Parse pasted rows of `topic, student_answer, explanation, expected_rule`.
 * Blank lines, `#` comments, and a leading header row are ignored. Nothing is
 * prefilled: the caller decides what to paste.
 */
export function parseRows(text: string): ParsedRow[] {
  const rows: ParsedRow[] = [];
  const lines = text.split(/\r?\n/);

  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return;

    const fields = splitFields(trimmed);
    if (isHeaderRow(fields)) return;

    const topicRaw = fields[0] ?? "";
    const studentAnswer = fields[1] ?? "";
    const explanation = fields[2] ?? "";
    const expectedRuleRaw = fields[3] ?? "";

    const topicId = TOPIC_ALIASES[topicRaw.trim().toLowerCase().replace(/\s+/g, " ")] ?? null;
    const ruleKey = expectedRuleRaw.trim().toUpperCase();
    const expectedRule = isRuleId(ruleKey) ? ruleKey : null;

    let problem: string | null = null;
    if (fields.length < 4) {
      problem = "Needs 4 fields: topic, student_answer, explanation, expected_rule.";
    } else if (!topicRaw.trim()) {
      problem = "Missing topic.";
    } else if (!topicId) {
      problem = `Unknown topic "${topicRaw.trim()}".`;
    } else if (!studentAnswer.trim()) {
      problem = "Missing student_answer.";
    } else if (!explanation.trim()) {
      problem = "Missing explanation.";
    } else if (!expectedRule) {
      problem = `Unknown expected_rule "${expectedRuleRaw.trim()}".`;
    } else if (!ruleBelongsToTopic(expectedRule, topicId)) {
      problem = `expected_rule ${expectedRule} is not a ${topicId} rule.`;
    }

    rows.push({
      line: index + 1,
      topicRaw,
      studentAnswer,
      explanation,
      expectedRuleRaw,
      topicId,
      expectedRule,
      problem,
    });
  });

  return rows;
}

/** Turn the matcher's verdict into one of the four row outcomes. */
export function classify(matcher: MatcherOutcome, expectedRule: RuleId | null): RowStatus {
  if (matcher.kind === "unclear") return "unclear";
  if (matcher.kind === "matched") {
    return matcher.ruleId === expectedRule ? "correct" : "wrong-rule";
  }
  return "error";
}

export type GroupSummary = {
  total: number;
  matcherCorrect: number;
  baselineTotal: number;
  baselineCorrect: number;
};

export type EvaluationSummary = {
  total: number;
  graded: number;
  correct: number;
  wrongRule: number;
  unclear: number;
  errored: number;
  errors: Array<{ line: number; message: string }>;
  baseline: { correct: number; incorrect: number; unavailable: number };
  sound: GroupSummary;
  flawed: GroupSummary;
};

function emptyGroup(): GroupSummary {
  return { total: 0, matcherCorrect: 0, baselineTotal: 0, baselineCorrect: 0 };
}

/** Count correct / wrong rule / UNCLEAR, keep errors separate, compare sound vs flawed. */
export function summarize(rows: EvaluatedRow[]): EvaluationSummary {
  const errors: Array<{ line: number; message: string }> = [];
  const sound = emptyGroup();
  const flawed = emptyGroup();
  let correct = 0;
  let wrongRule = 0;
  let unclear = 0;
  let errored = 0;
  let graded = 0;
  const baseline = { correct: 0, incorrect: 0, unavailable: 0 };

  for (const row of rows) {
    if (row.problem || !row.expectedRule) {
      errored += 1;
      errors.push({ line: row.line, message: row.problem ?? "Row could not be graded." });
      continue;
    }

    graded += 1;
    if (row.matcher.kind === "error") {
      errors.push({ line: row.line, message: `matcher: ${row.matcher.message}` });
    }
    if (row.baseline.kind === "error") {
      errors.push({ line: row.line, message: `baseline: ${row.baseline.message}` });
    }

    if (row.status === "correct") correct += 1;
    else if (row.status === "wrong-rule") wrongRule += 1;
    else if (row.status === "unclear") unclear += 1;
    else errored += 1;

    const kind = ruleKind(row.expectedRule);
    const group = kind === "sound" ? sound : kind === "shortcut" ? flawed : null;
    if (group) group.total += 1;
    if (group && row.status === "correct") group.matcherCorrect += 1;

    if (row.baseline.kind === "ok") {
      const baselineRight = row.baseline.sound === (kind === "sound");
      if (group) {
        group.baselineTotal += 1;
        if (baselineRight) group.baselineCorrect += 1;
      }
      if (baselineRight) baseline.correct += 1;
      else baseline.incorrect += 1;
    } else {
      baseline.unavailable += 1;
    }
  }

  return {
    total: rows.length,
    graded,
    correct,
    wrongRule,
    unclear,
    errored,
    errors,
    baseline,
    sound,
    flawed,
  };
}

function csvCell(value: string): string {
  const escaped = value.replace(/"/g, '""');
  return /[",\n]/.test(value) ? `"${escaped}"` : escaped;
}

/** Build a CSV of every row, including its error text. */
export function buildCsv(rows: EvaluatedRow[]): string {
  const header = [
    "row",
    "topic",
    "student_answer",
    "explanation",
    "expected_rule",
    "expected_kind",
    "matcher_outcome",
    "matcher_rule",
    "baseline_sound",
    "baseline_correct",
    "status",
    "error",
  ];
  const lines = [header.join(",")];

  for (const row of rows) {
    const expectedKind = row.expectedRule ? (ruleKind(row.expectedRule) ?? "") : "";
    const matcherOutcome =
      row.matcher.kind === "matched"
        ? row.matcher.ruleId
        : row.matcher.kind === "unclear"
          ? "UNCLEAR"
          : row.matcher.kind === "error"
            ? "error"
            : "skipped";
    const matcherRule = row.matcher.kind === "matched" ? row.matcher.ruleId : "";
    const baselineSound =
      row.baseline.kind === "ok" ? (row.baseline.sound ? "yes" : "no") : row.baseline.kind === "error" ? "error" : "";
    const baselineCorrect =
      row.baseline.kind === "ok" && row.expectedRule
        ? row.baseline.sound === (ruleKind(row.expectedRule) === "sound")
          ? "yes"
          : "no"
        : "";
    const error = row.problem ?? row.error ?? "";

    lines.push(
      [
        String(row.line),
        row.topicRaw,
        row.studentAnswer,
        row.explanation,
        row.expectedRuleRaw,
        expectedKind,
        matcherOutcome,
        matcherRule,
        baselineSound,
        baselineCorrect,
        row.status,
        error,
      ]
        .map(csvCell)
        .join(","),
    );
  }

  return lines.join("\n");
}
