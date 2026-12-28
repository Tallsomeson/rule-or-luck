import type { Problem, RuleId } from "./lucky-rules";

export type TopicId = "fractions" | "negative" | "decimals";
export type RuleKind = "sound" | "shortcut";

export type RuleContent = {
  id: RuleId;
  topic: TopicId;
  title: string;
  statement: string;
  why: string;
  kind: RuleKind;
};

export type TopicContent = {
  id: TopicId;
  number: string;
  title: string;
  shortTitle: string;
  description: string;
  defaultRule: RuleId;
};

export const TOPICS: Record<TopicId, TopicContent> = {
  fractions: {
    id: "fractions",
    number: "01",
    title: "Fractions",
    shortTitle: "Simplify",
    description: "Does cancelling a digit really keep the fraction’s value?",
    defaultRule: "F_CANCEL",
  },
  negative: {
    id: "negative",
    number: "02",
    title: "Negative numbers",
    shortTitle: "Subtract",
    description: "When does a subtraction shortcut change the sign?",
    defaultRule: "N_ALWAYS_POSITIVE",
  },
  decimals: {
    id: "decimals",
    number: "03",
    title: "Decimals",
    shortTitle: "Compare",
    description: "Does more digits after the point mean a larger number?",
    defaultRule: "D_LONGER",
  },
};

export const TOPIC_LIST = [TOPICS.fractions, TOPICS.negative, TOPICS.decimals] as const;

/** The starting problem shown for each topic in the Solve step. */
export const START_PROBLEMS: Record<TopicId, Problem> = {
  fractions: { topic: "fractions", numerator: 16, denominator: 64 },
  negative: { topic: "negative", a: -3, b: -5 },
  decimals: { topic: "decimals", left: 625, leftPlaces: 3, right: 5, rightPlaces: 1 },
};

export const RULES: Record<TopicId, readonly RuleContent[]> = {
  fractions: [
    {
      id: "F_SOUND",
      topic: "fractions",
      title: "Divide by the GCD",
      statement: "Divide the numerator and denominator by their greatest common divisor.",
      why: "Dividing both parts by the same non-zero number keeps the fraction’s value unchanged.",
      kind: "sound",
    },
    {
      id: "F_CANCEL",
      topic: "fractions",
      title: "Cancel a matching digit",
      statement: "Delete one matching digit from the top and bottom, using the fixed position order.",
      why: "A matching digit is not a common factor. Sometimes the shortcut agrees by coincidence.",
      kind: "shortcut",
    },
  ],
  negative: [
    {
      id: "N_SOUND",
      topic: "negative",
      title: "Add the opposite",
      statement: "Rewrite a − b as a + (−b).",
      why: "Subtracting a number is the same as adding its opposite.",
      kind: "sound",
    },
    {
      id: "N_ALWAYS_POSITIVE",
      topic: "negative",
      title: "The answer is always positive",
      statement: "Only when a and b are both negative, answer |a − b|.",
      why: "Taking an absolute value removes the sign. The correct difference can still be negative.",
      kind: "shortcut",
    },
    {
      id: "N_IGNORE_SIGNS",
      topic: "negative",
      title: "Ignore the signs",
      statement: "Answer ||a| − |b||, whatever the original signs were.",
      why: "Discarding the signs also discards information that the correct subtraction needs.",
      kind: "shortcut",
    },
  ],
  decimals: [
    {
      id: "D_SOUND",
      topic: "decimals",
      title: "Pad with zeros",
      statement: "Give both decimals the same number of places, then compare the digits.",
      why: "Adding zeros after the last decimal digit does not change the number’s value.",
      kind: "sound",
    },
    {
      id: "D_LONGER",
      topic: "decimals",
      title: "Compare the digits as whole numbers",
      statement: "Compare all digits after the point as if they formed whole numbers.",
      why: "Digits in different place-lengths have different place values, so the raw whole-number comparison can mislead.",
      kind: "shortcut",
    },
    {
      id: "D_SHORTER",
      topic: "decimals",
      title: "Fewer places means larger",
      statement: "Choose the number with fewer decimal places; if lengths match, compare the digits.",
      why: "The number of written places does not decide size. Place value does.",
      kind: "shortcut",
    },
  ],
};
