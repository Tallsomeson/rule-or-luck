import { createServerFn } from "@tanstack/react-start";

import { matchStudentMethod, type MatchRuleResult } from "./match-rule.server";

type MatchRuleRequest = {
  topicId: string;
  studentText: string;
  startAnswer: string;
};

export const matchStudentMethodFn = createServerFn({ method: "POST" })
  .validator((data: MatchRuleRequest) => data)
  .handler(async ({ data }): Promise<MatchRuleResult> => {
    if (
      data.topicId !== "fractions" &&
      data.topicId !== "negative" &&
      data.topicId !== "decimals"
    ) {
      return { kind: "error", message: "Unknown topic" };
    }
    return matchStudentMethod({
      topicId: data.topicId,
      studentText: typeof data.studentText === "string" ? data.studentText : "",
      startAnswer: typeof data.startAnswer === "string" ? data.startAnswer : "",
    });
  });
