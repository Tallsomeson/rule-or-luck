import { createServerFn } from "@tanstack/react-start";

import { matchStudentMethod } from "./match-rule.server";
import { soundCheck } from "./sound-check.server";
import type { TopicId } from "./lucky-content";
import type { BaselineOutcome, MatcherOutcome } from "./evaluate";

/** Hard cap so a pasted file cannot fan out into hundreds of model calls. */
const MAX_ROWS = 200;

export type EvaluateRequestRow = {
  topicId: TopicId;
  studentAnswer: string;
  explanation: string;
};

export type EvaluateResponseRow = {
  matcher: MatcherOutcome;
  baseline: BaselineOutcome;
};

function isTopicId(value: unknown): value is TopicId {
  return value === "fractions" || value === "negative" || value === "decimals";
}

/**
 * Run every pasted row through the matcher and the sound/unsound baseline.
 * Rows run one at a time so the gateway is not flooded.
 */
export const evaluateRowsFn = createServerFn({ method: "POST" })
  .validator((data: { rows: EvaluateRequestRow[] }) => data)
  .handler(async ({ data }): Promise<EvaluateResponseRow[]> => {
    const rows = Array.isArray(data?.rows) ? data.rows.slice(0, MAX_ROWS) : [];
    const results: EvaluateResponseRow[] = [];

    for (const row of rows) {
      const topicId = row?.topicId;
      if (!isTopicId(topicId)) {
        results.push({
          matcher: { kind: "error", message: "Unknown topic" },
          baseline: { kind: "error", message: "Unknown topic" },
        });
        continue;
      }

      const studentAnswer = typeof row.studentAnswer === "string" ? row.studentAnswer : "";
      const explanation = typeof row.explanation === "string" ? row.explanation : "";

      const match = await matchStudentMethod({
        topicId,
        studentText: explanation,
        startAnswer: studentAnswer,
      });
      const matcher: MatcherOutcome =
        match.kind === "matched"
          ? { kind: "matched", ruleId: match.ruleId }
          : match.kind === "unclear"
            ? { kind: "unclear" }
            : { kind: "error", message: match.message };

      const sound = await soundCheck({ topicId, studentText: explanation, startAnswer: studentAnswer });
      const baseline: BaselineOutcome =
        sound.kind === "ok" ? { kind: "ok", sound: sound.sound } : { kind: "error", message: sound.message };

      results.push({ matcher, baseline });
    }

    return results;
  });
