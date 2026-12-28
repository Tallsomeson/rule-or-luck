export type FractionProblem = {
  topic: "fractions";
  numerator: number;
  denominator: number;
};
export type NegativeProblem = { topic: "negative"; a: number; b: number };
export type DecimalProblem = {
  topic: "decimals";
  left: number;
  leftPlaces: number;
  right: number;
  rightPlaces: number;
};
export type Problem = FractionProblem | NegativeProblem | DecimalProblem;
export type FractionAnswer = { numerator: number; denominator: number };
export type DecimalSide = "left" | "right";
export type Answer = FractionAnswer | number | DecimalSide;
export type RuleId =
  | "F_SOUND"
  | "F_CANCEL"
  | "N_SOUND"
  | "N_ALWAYS_POSITIVE"
  | "N_IGNORE_SIGNS"
  | "D_SOUND"
  | "D_LONGER"
  | "D_SHORTER";
export type RuleStatus = "works" | "fails" | "not_applicable";
export type BreakMapEntry = {
  id: string;
  problem: Problem;
  expected: Answer;
  actual: Answer | null;
  status: RuleStatus;
};
export const RULE_IDS: readonly RuleId[];
export function correctAnswer(problem: Problem): Answer;
export function applyRule(ruleId: RuleId, problem: Problem): Answer | null;
export function breakMap(ruleId: RuleId): BreakMapEntry[];
export function formatDecimal(value: number, places: number): string;
export function formatProblem(problem: Problem): string;
export function formatAnswer(problem: Problem, answer: Answer | null): string;
