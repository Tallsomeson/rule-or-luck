import { useState } from "react";
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Brain,
  Calculator,
  Check,
  CheckCircle,
  Divide,
  Edit,
  Flag,
  FlaskConical,
  Grid3x3,
  HelpCircle,
  Info,
  Lightbulb,
  LineChart,
  Loader2,
  Minus,
  PlayCircle,
  RotateCcw,
  Shapes,
  ShieldCheck,
  X,
} from "lucide-react";

import {
  RULES,
  START_PROBLEMS,
  TOPICS,
  TOPIC_LIST,
  type RuleContent,
  type TopicId,
} from "@/lib/lucky-content";
import { compareAnswer } from "@/lib/lucky-answers";
import { matchStudentMethodFn } from "@/lib/match-rule.functions";
import {
  applyRule,
  breakMap,
  correctAnswer,
  formatAnswer,
  formatProblem,
  type Problem,
  type RuleId,
  type RuleStatus,
} from "@/lib/lucky-rules";
import { SiteNav } from "@/components/site-nav";

const RULE_BY_ID = Object.fromEntries(
  Object.values(RULES)
    .flat()
    .map((rule) => [rule.id, rule]),
) as Record<RuleId, RuleContent>;

/** Counterexample for each flawed rule (step 4). Sound rules have none. */
const COUNTEREXAMPLES: Record<RuleId, Problem | null> = {
  F_SOUND: null,
  F_CANCEL: { topic: "fractions", numerator: 12, denominator: 24 },
  N_SOUND: null,
  N_ALWAYS_POSITIVE: { topic: "negative", a: -5, b: -3 },
  N_IGNORE_SIGNS: { topic: "negative", a: -5, b: -3 },
  D_SOUND: null,
  D_LONGER: { topic: "decimals", left: 45, leftPlaces: 2, right: 6, rightPlaces: 1 },
  D_SHORTER: { topic: "decimals", left: 75, leftPlaces: 2, right: 6, rightPlaces: 1 },
};

/** Fresh problem for the transfer step (step 7). */
const TRANSFER_PROBLEMS: Record<TopicId, Problem> = {
  fractions: { topic: "fractions", numerator: 12, denominator: 18 },
  negative: { topic: "negative", a: -7, b: -2 },
  decimals: { topic: "decimals", left: 7, leftPlaces: 1, right: 238, rightPlaces: 3 },
};

/** One worked step for the confirm screen (step 3), keyed to each start problem. */
const WORKED_STEP: Record<RuleId, string> = {
  F_SOUND: "GCD(16, 64) = 16, so 16/64 simplifies to 1/4.",
  F_CANCEL: "Delete the matching 6 from top and bottom: 16/64 becomes 1/4.",
  N_SOUND: "Rewrite the subtraction as addition: −3 − (−5) = −3 + 5 = 2.",
  N_ALWAYS_POSITIVE: "Both numbers are negative, so answer |−3 − (−5)| = 2.",
  N_IGNORE_SIGNS: "Drop the signs: | |−3| − |−5| | = |3 − 5| = 2.",
  D_SOUND: "Pad to the same length: 0.625 vs 0.500, and 0.625 is larger.",
  D_LONGER: "Compare the digits as whole numbers: 625 vs 5, so pick 0.625.",
  D_SHORTER: "Fewer places wins: 0.5 has 1 place vs 3, so pick 0.5.",
};

/**
 * Saved 16/64 story for the prepared example. It replays the flow with fixed input,
 * so the example never calls the AI.
 */
const DEMO_TOPIC: TopicId = "fractions";
const DEMO_ANSWER = "1/4";
const DEMO_RULE: RuleId = "F_CANCEL";
const DEMO_EXPLANATION =
  "For 16/64 I noticed the 6 appears on the top and bottom, so I cancelled the matching 6 and got 1/4.";

const STATUS_LABELS: Record<RuleStatus, string> = {
  works: "Works",
  fails: "Fails",
  not_applicable: "Not applicable",
};

/* ---------------------------------------------------------------------------
 * Shared recipes from the Lucky? design spec.
 * ------------------------------------------------------------------------- */

const CARD_PRIMARY =
  "rounded-lg bg-light-surface-container-lowest border-2 border-light-primary shadow-[0_6px_0_0_#0F1E36]";
const CARD_SOFT =
  "rounded-lg bg-light-surface-container-lowest border-2 border-light-outline-variant shadow-[0_2px_0_0_rgba(15,30,54,0.08)]";
const BTN_PRIMARY =
  "inline-flex items-center justify-center gap-gutter-sm rounded border-2 border-light-primary bg-light-primary px-gutter-lg py-3 font-label text-label-lg text-light-on-primary shadow-[0_3px_0_0_rgba(15,30,54,0.25)] transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-secondary disabled:cursor-not-allowed disabled:opacity-40";
const BTN_SECONDARY =
  "inline-flex items-center justify-center gap-gutter-sm rounded border-2 border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-2.5 font-label text-label-md text-light-on-surface shadow-[0_2px_0_0_rgba(15,30,54,0.08)] transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-secondary";
const FIELD =
  "w-full rounded border-2 border-light-outline-variant bg-light-surface-container-low px-gutter-md py-3 text-light-on-surface placeholder:text-light-on-surface-variant focus:border-topic-fractions focus:bg-light-surface-container-lowest focus:ring-0";

const TOPIC_STYLE: Record<
  TopicId,
  { tint: string; border: string; solid: string; text: string; shadow: string }
> = {
  fractions: {
    tint: "bg-topic-fractions-tint text-on-topic-fractions-tint",
    border: "border-topic-fractions",
    solid: "bg-topic-fractions text-on-topic-fractions",
    text: "text-topic-fractions",
    shadow: "shadow-[0_5px_0_0_#1D4ED8]",
  },
  negative: {
    tint: "bg-topic-negatives-tint text-on-topic-negatives-tint",
    border: "border-topic-negatives",
    solid: "bg-topic-negatives text-on-topic-negatives",
    text: "text-topic-negatives",
    shadow: "shadow-[0_5px_0_0_#C2410C]",
  },
  decimals: {
    tint: "bg-topic-decimals-tint text-on-topic-decimals-tint",
    border: "border-topic-decimals",
    solid: "bg-topic-decimals text-on-topic-decimals",
    text: "text-topic-decimals",
    shadow: "shadow-[0_5px_0_0_#0F766E]",
  },
};

type Step = "home" | "solve" | "match" | "confirm" | "test" | "map" | "fix" | "transfer";

type Verdict = "correct" | "incorrect" | "unclear";

type MatchState = "loading" | "unclear" | "error";

/** Compare a student's typed answer against the engine's correct answer. */
function gradeAnswer(problem: Problem, raw: string): Verdict {
  const comparison = compareAnswer(problem, correctAnswer(problem), raw);
  if (comparison === "match") return "correct";
  if (comparison === "mismatch") return "incorrect";
  return "unclear";
}

function answerPlaceholder(problem: Problem): string {
  if (problem.topic === "fractions") return "e.g. 1/4";
  if (problem.topic === "negative") return "e.g. 2";
  return "e.g. 0.625";
}

function TopicIcon({ topic }: { topic: TopicId }) {
  if (topic === "fractions") return <Divide className="h-5 w-5" aria-hidden="true" />;
  if (topic === "negative") return <Minus className="h-5 w-5" aria-hidden="true" />;
  return <ArrowLeftRight className="h-5 w-5" aria-hidden="true" />;
}

function StatusIcon({ status, className = "h-4 w-4" }: { status: RuleStatus; className?: string }) {
  if (status === "works") return <Check className={className} aria-hidden="true" />;
  if (status === "fails") return <X className={className} aria-hidden="true" />;
  return <Minus className={className} aria-hidden="true" />;
}

function ProblemVisual({ problem }: { problem: Problem }) {
  if (problem.topic === "decimals") {
    return (
      <span className="font-mono text-mono-lg-mobile tabular-nums text-light-on-surface sm:text-mono-lg">
        {formatProblem(problem)}
      </span>
    );
  }
  const value =
    problem.topic === "fractions" ? `${problem.numerator}/${problem.denominator}` : `${problem.a} − (${problem.b})`;
  return (
    <span className="font-mono text-mono-lg-mobile tabular-nums text-light-on-surface sm:text-mono-lg">
      {value}
    </span>
  );
}

function PrimaryButton({
  children,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={BTN_PRIMARY}>
      {children}
    </button>
  );
}

function GhostButton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={BTN_SECONDARY}>
      {children}
    </button>
  );
}

/** Small pill used for step / status context. */
function Pill({
  family = "works",
  children,
}: {
  family?: "works" | "na" | "gold";
  children: React.ReactNode;
}) {
  const styles = {
    works: "bg-rule-works-tint text-on-rule-works-tint border-rule-works",
    na: "bg-rule-na-tint text-on-rule-na-tint border-rule-na",
    gold: "bg-highlight-gold-tint text-on-highlight-gold-tint border-highlight-gold",
  }[family];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 ${styles}`}>
      {children}
    </span>
  );
}

function BreakMapGrid({
  entries,
  selectedId,
  onSelect,
}: {
  entries: ReturnType<typeof breakMap>;
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const cellStyles: Record<RuleStatus, string> = {
    works: "bg-rule-works text-on-rule-works",
    fails: "bg-rule-fails text-on-rule-fails",
    not_applicable: "bg-light-surface-container-highest text-on-rule-na-tint",
  };
  return (
    <div
      className="grid grid-cols-10 gap-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-low p-gutter-sm"
      role="grid"
      aria-label="10 by 10 break map of 100 fixed problems"
    >
      {entries.map((entry) => {
        const selected = selectedId === entry.id;
        return (
          <button
            key={entry.id}
            type="button"
            aria-pressed={selected}
            aria-label={`${entry.id}: ${formatProblem(entry.problem)} — ${STATUS_LABELS[entry.status]}`}
            onClick={() => onSelect(entry.id)}
            className={`flex h-8 items-center justify-center rounded-sm font-label text-label-sm transition-transform duration-state-change hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-light-secondary ${cellStyles[entry.status]} ${
              selected ? "ring-2 ring-light-primary ring-offset-1" : ""
            }`}
          >
            <StatusIcon status={entry.status} className="h-3.5 w-3.5" />
          </button>
        );
      })}
    </div>
  );
}

function useBreakMap(ruleId: RuleId) {
  const [entries] = useState(() => breakMap(ruleId));
  const [selectedId, setSelectedId] = useState(entries[0]?.id ?? "");

  const counts = {
    works: entries.filter((entry) => entry.status === "works").length,
    fails: entries.filter((entry) => entry.status === "fails").length,
    not_applicable: entries.filter((entry) => entry.status === "not_applicable").length,
  };
  const selected = entries.find((entry) => entry.id === selectedId) ?? entries[0];

  return { entries, counts, selected, selectedId, setSelectedId };
}

function CountCard({ status, count }: { status: RuleStatus; count: number }) {
  const styles: Record<RuleStatus, string> = {
    works: "border-rule-works bg-rule-works-tint text-on-rule-works-tint",
    fails: "border-rule-fails bg-rule-fails-tint text-on-rule-fails-tint",
    not_applicable: "border-rule-na bg-rule-na-tint text-on-rule-na-tint",
  };
  return (
    <div className={`flex flex-col gap-gutter-xs rounded-md border-2 p-gutter-md ${styles[status]}`}>
      <span className="font-label text-label-sm uppercase">{STATUS_LABELS[status]}</span>
      <span className="font-headline text-display-md-mobile tabular-nums">{count}</span>
    </div>
  );
}

function InspectBadge({ status }: { status: RuleStatus }) {
  const styles: Record<RuleStatus, string> = {
    works: "border-rule-works bg-rule-works-tint text-on-rule-works-tint",
    fails: "border-rule-fails bg-rule-fails-tint text-on-rule-fails-tint",
    not_applicable: "border-rule-na bg-rule-na-tint text-on-rule-na-tint",
  };
  const labels: Record<RuleStatus, string> = {
    works: "Rule works",
    fails: "Rule fails",
    not_applicable: "Does not apply",
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 font-label text-label-sm ${styles[status]}`}>
      <StatusIcon status={status} className="h-3.5 w-3.5" />
      {labels[status]}
    </span>
  );
}

/** The 10×10 map workspace: grid on the left, counts + inspector on the right. */
function MapWorkspace({ ruleId, next }: { ruleId: RuleId; next?: React.ReactNode }) {
  const { entries, counts, selected, selectedId, setSelectedId } = useBreakMap(ruleId);

  return (
    <section className="grid grid-cols-1 items-start gap-gutter-xl lg:grid-cols-12">
      <div className="lg:col-span-7">
        <article className={`${CARD_PRIMARY} flex flex-col gap-gutter-md p-gutter-lg`}>
          <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div>
              <h1 className="font-headline text-headline-md text-light-on-surface">
                Every problem, marked by real calculation
              </h1>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Tap any square to inspect the problem, your rule&rsquo;s answer, and the true value.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-md">
              <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-on-rule-works-tint">
                <span className="h-3 w-3 rounded-sm bg-rule-works" /> Green agrees
              </span>
              <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-on-rule-fails-tint">
                <span className="h-3 w-3 rounded-sm bg-rule-fails" /> Red disagrees
              </span>
              <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-on-rule-na-tint">
                <span className="h-3 w-3 rounded-sm bg-rule-na" /> Grey not applicable
              </span>
            </div>
          </header>

          <BreakMapGrid entries={entries} selectedId={selectedId} onSelect={setSelectedId} />
          <p className="font-body text-body-sm text-light-on-surface-variant">
            100 fixed problems, same order every time. Counts come straight from the calculation.
          </p>
        </article>
      </div>

      <aside className="flex flex-col gap-gutter-lg lg:col-span-5">
        <div className="grid grid-cols-3 items-stretch gap-gutter-sm">
          <CountCard status="works" count={counts.works} />
          <CountCard status="fails" count={counts.fails} />
          <CountCard status="not_applicable" count={counts.not_applicable} />
        </div>

        {selected && (
          <article
            className={`${CARD_SOFT} flex flex-col gap-gutter-md p-gutter-lg`}
            aria-live="polite"
          >
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-sm uppercase text-light-on-surface-variant">
                Selected problem
              </span>
              <InspectBadge status={selected.status} />
            </div>

            <div className="rounded bg-light-surface-container-low p-gutter-md text-center">
              <span className="font-mono text-mono-lg-mobile tabular-nums text-light-on-surface">
                {formatProblem(selected.problem)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-gutter-sm">
              <div className="flex flex-col gap-gutter-xs rounded bg-light-surface-container-low p-gutter-sm">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Rule&rsquo;s answer
                </span>
                <span className="font-mono text-mono-md tabular-nums text-light-on-surface">
                  {formatAnswer(selected.problem, selected.actual)}
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs rounded bg-light-surface-container-low p-gutter-sm">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Correct answer
                </span>
                <span className="font-mono text-mono-md tabular-nums text-light-on-surface">
                  {formatAnswer(selected.problem, selected.expected)}
                </span>
              </div>
            </div>
          </article>
        )}

        {next}
      </aside>
    </section>
  );
}

function MiniBreakMap() {
  const [entries] = useState(() => breakMap("F_CANCEL"));
  const cls: Record<RuleStatus, string> = {
    works: "bg-rule-works",
    fails: "bg-rule-fails",
    not_applicable: "bg-light-surface-container-highest",
  };
  return (
    <div
      className="grid grid-cols-10 gap-1"
      role="img"
      aria-label="Preview of the 100-problem break map for cancelling a matching digit"
    >
      {entries.map((entry) => (
        <span key={entry.id} className={`h-3 rounded-sm ${cls[entry.status]}`} />
      ))}
    </div>
  );
}

export function LuckyFlow() {
  const [step, setStep] = useState<Step>("home");
  const [topicId, setTopicId] = useState<TopicId | null>(null);
  const [ruleId, setRuleId] = useState<RuleId | null>(null);

  const [startAnswer, setStartAnswer] = useState("");
  const [startReason, setStartReason] = useState("");

  const [matchState, setMatchState] = useState<MatchState>("loading");
  const [matchFollowUp, setMatchFollowUp] = useState("");
  const [matchError, setMatchError] = useState("");

  const [testAnswer, setTestAnswer] = useState("");
  const [testRevealed, setTestRevealed] = useState(false);

  const [fixedMethod, setFixedMethod] = useState("");
  const [fixedSubmitted, setFixedSubmitted] = useState(false);

  const [transferAnswer, setTransferAnswer] = useState("");
  const [transferChecked, setTransferChecked] = useState(false);

  // True while replaying the prepared example: the AI is never called.
  const [demo, setDemo] = useState(false);

  const rule = ruleId ? RULE_BY_ID[ruleId] : null;
  const startProblem = topicId ? START_PROBLEMS[topicId] : null;
  const topicStyle = topicId ? TOPIC_STYLE[topicId] : TOPIC_STYLE.fractions;

  /** Replay the saved 16/64 story. No AI call. */
  function startDemo() {
    setDemo(true);
    setTopicId(DEMO_TOPIC);
    setRuleId(null);
    setStartAnswer(DEMO_ANSWER);
    setStartReason(DEMO_EXPLANATION);
    setMatchState("loading");
    setMatchFollowUp("");
    setMatchError("");
    setTestAnswer("");
    setTestRevealed(false);
    setFixedMethod("");
    setFixedSubmitted(false);
    setTransferAnswer("");
    setTransferChecked(false);
    setStep("solve");
  }

  /** Send the student's own words to the backend and use its verdict. */
  async function identifyRule() {
    if (!topicId) return;
    if (demo) {
      // Prepared example: use the saved method instead of calling the AI.
      setRuleId(DEMO_RULE);
      setStep("confirm");
      return;
    }
    setStep("match");
    setMatchState("loading");
    setMatchFollowUp("");
    setMatchError("");
    try {
      const result = await matchStudentMethodFn({
        data: {
          topicId,
          studentText: startReason.slice(0, 500),
          startAnswer,
        },
      });
      if (result.kind === "matched") {
        setRuleId(result.ruleId);
        setStep("confirm");
        return;
      }
      if (result.kind === "unclear") {
        setMatchFollowUp(result.followUp);
        setMatchState("unclear");
        return;
      }
      setMatchError(result.message);
      setMatchState("error");
    } catch (error) {
      setMatchError(error instanceof Error ? error.message : "Unknown error");
      setMatchState("error");
    }
  }

  function goBack() {
    if (step === "solve") setStep("home");
    else if (step === "match") setStep("solve");
    else if (step === "confirm") setStep("solve");
    else if (step === "test") setStep("confirm");
    else if (step === "map") setStep("test");
    else if (step === "fix") setStep("map");
    else if (step === "transfer") setStep(rule?.kind === "sound" ? "test" : "fix");
  }

  function reset() {
    setStep("home");
    setTopicId(null);
    setRuleId(null);
    setDemo(false);
    setStartAnswer("");
    setStartReason("");
    setMatchState("loading");
    setMatchFollowUp("");
    setMatchError("");
    setTestAnswer("");
    setTestRevealed(false);
    setFixedMethod("");
    setFixedSubmitted(false);
    setTransferAnswer("");
    setTransferChecked(false);
  }

  const isHome = step === "home";

  return (
    <div className="flex min-h-screen flex-col bg-light-surface font-body text-light-on-surface">
      <header className="w-full border-b-2 border-light-outline-variant bg-light-surface-container-lowest">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-gutter-md px-gutter-md py-gutter-md lg:px-gutter-lg">
          <button
            type="button"
            onClick={reset}
            aria-label="Lucky? home"
            className="inline-flex items-center gap-gutter-sm rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-secondary"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded bg-light-primary font-headline text-headline-md text-highlight-gold shadow-[0_2px_0_0_rgba(15,30,54,0.25)]">
              ?
            </span>
            <span className="font-headline text-headline-md text-light-on-surface">Lucky?</span>
          </button>
          <div className="flex flex-wrap items-center gap-gutter-md">
            <SiteNav current="home" />
            <span className="hidden md:inline-flex">
              <Pill family="works">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span className="font-label text-label-sm">No sign-up. No personal data.</span>
              </Pill>
            </span>
          </div>
        </div>
      </header>

      <main
        className={
          isHome
            ? "mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-section px-gutter-md py-gutter-xl lg:px-gutter-lg lg:py-section"
            : "mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-gutter-lg px-gutter-md py-gutter-lg lg:px-gutter-lg lg:py-gutter-xl"
        }
      >
        {demo && (
          <div className="rounded-md border-2 border-highlight-gold bg-highlight-gold-tint px-gutter-md py-gutter-sm text-on-highlight-gold-tint">
            <p className="font-label text-label-sm uppercase">Prepared example</p>
            <p className="mt-1 font-body text-body-sm">
              60-second walkthrough of the 16/64 story. A saved explanation is used, so no AI is
              called here.
            </p>
          </div>
        )}

        {step !== "home" && (
          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <button type="button" onClick={goBack} className={BTN_SECONDARY}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
            </button>
            {topicId && (
              <Pill family="works">
                <Flag className="h-4 w-4" aria-hidden="true" />
                <span className="font-label text-label-md">
                  {TOPICS[topicId].title}
                  {rule ? ` · ${rule.id} · ${rule.title}` : ""}
                </span>
              </Pill>
            )}
          </div>
        )}

        {step === "home" && (
          <div className="flex flex-col gap-section">
            <section className="grid grid-cols-1 items-center gap-gutter-xl lg:grid-cols-12">
              <div className="flex flex-col items-start gap-gutter-lg lg:col-span-7">
                <Pill family="gold">
                  <FlaskConical className="h-4 w-4" aria-hidden="true" />
                  <span className="font-label text-label-sm uppercase">
                    A tiny lab for mathematical shortcuts
                  </span>
                </Pill>

                <h1 className="font-headline text-display-lg-mobile text-balance text-light-on-surface lg:text-display-lg">
                  You got it right. Would your method{" "}
                  <span className="text-rule-works underline decoration-highlight-gold decoration-4 underline-offset-4">
                    still work?
                  </span>
                </h1>

                <p className="max-w-prose text-pretty font-body text-body-lg text-light-on-surface-variant">
                  A correct answer can be luck. Pick a topic, bring your method, and see the exact
                  100-problem map of where it holds and where it breaks.
                </p>

                <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-xs">
                  <PrimaryButton onClick={startDemo}>
                    <PlayCircle className="h-5 w-5" aria-hidden="true" /> Watch a 60-second example
                  </PrimaryButton>
                  <span className="inline-flex items-center rounded-full border-2 border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-label text-label-sm uppercase text-light-on-surface-variant">
                    Prepared example · No AI
                  </span>
                </div>
              </div>

              <aside className="lg:col-span-5">
                <article className={`${CARD_PRIMARY} flex flex-col gap-gutter-md p-gutter-lg`}>
                  <header className="flex items-center justify-between gap-gutter-sm">
                    <div className="flex items-center gap-gutter-sm">
                      <span className="flex h-8 w-8 items-center justify-center rounded bg-topic-fractions text-on-topic-fractions">
                        <Grid3x3 className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="font-title text-title-md text-light-on-surface">
                        The &ldquo;cross out digits&rdquo; test
                      </span>
                    </div>
                    <span className="rounded-full bg-highlight-gold px-2.5 py-0.5 font-label text-label-sm text-on-highlight-gold">
                      16/64
                    </span>
                  </header>

                  <div className="grid grid-cols-2 gap-gutter-sm">
                    <div className="flex flex-col gap-gutter-xs rounded border-2 border-rule-works bg-rule-works-tint p-gutter-md">
                      <div className="flex items-center justify-between">
                        <span className="font-label text-label-sm text-on-rule-works-tint">Works here</span>
                        <CheckCircle className="h-4 w-4 text-rule-works" aria-hidden="true" />
                      </div>
                      <span className="font-mono text-mono-md tabular-nums text-on-rule-works-tint">
                        16/64 → 1/4
                      </span>
                      <span className="font-body text-body-sm text-on-rule-works-tint">True value: 1/4</span>
                    </div>
                    <div className="flex flex-col gap-gutter-xs rounded border-2 border-rule-fails bg-rule-fails-tint p-gutter-md">
                      <div className="flex items-center justify-between">
                        <span className="font-label text-label-sm text-on-rule-fails-tint">Breaks here</span>
                        <X className="h-4 w-4 text-rule-fails" aria-hidden="true" />
                      </div>
                      <span className="font-mono text-mono-md tabular-nums text-on-rule-fails-tint">
                        12/24 → 1/4
                      </span>
                      <span className="font-body text-body-sm text-on-rule-fails-tint">True value: 1/2</span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-low p-gutter-md">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="font-label text-label-md text-light-on-surface">
                        100-problem Break Map
                      </span>
                      <div className="flex items-center gap-gutter-sm">
                        <span className="inline-flex items-center gap-1 font-label text-label-sm text-on-rule-works-tint">
                          <span className="h-2.5 w-2.5 rounded-sm bg-rule-works" /> Works
                        </span>
                        <span className="inline-flex items-center gap-1 font-label text-label-sm text-on-rule-fails-tint">
                          <span className="h-2.5 w-2.5 rounded-sm bg-rule-fails" /> Fails
                        </span>
                        <span className="inline-flex items-center gap-1 font-label text-label-sm text-on-rule-na-tint">
                          <span className="h-2.5 w-2.5 rounded-sm bg-rule-na" /> N/A
                        </span>
                      </div>
                    </div>
                    <MiniBreakMap />
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      Most shortcuts only work by accident. Test yours across 100 cases.
                    </p>
                  </div>
                </article>
              </aside>
            </section>

            <section id="topics" aria-label="Choose a topic" className="flex flex-col gap-gutter-lg">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm uppercase text-topic-fractions">
                  Choose a topic
                </span>
                <h2 className="font-headline text-headline-lg text-light-on-surface">
                  Three topics. One question.
                </h2>
              </div>

              <div className="grid grid-cols-1 items-stretch gap-gutter-lg md:grid-cols-3">
                {TOPIC_LIST.map((topic) => {
                  const style = TOPIC_STYLE[topic.id];
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => {
                        setTopicId(topic.id);
                        setStartAnswer("");
                        setStartReason("");
                        setRuleId(null);
                        setStep("solve");
                      }}
                      className={`flex h-full flex-col justify-between gap-gutter-lg rounded-md border-2 p-gutter-lg text-left transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 ${style.tint} ${style.border} ${style.shadow}`}
                    >
                      <div className="flex flex-col gap-gutter-md">
                        <div className="flex items-center justify-between gap-gutter-sm">
                          <span
                            className={`flex h-11 w-11 items-center justify-center rounded ${style.solid}`}
                          >
                            <TopicIcon topic={topic.id} />
                          </span>
                          <span
                            className={`rounded-sm border bg-light-surface-container-lowest px-3 py-1 font-mono text-mono-md tabular-nums ${style.border} ${style.text}`}
                          >
                            {topic.number}
                          </span>
                        </div>
                        <div className="flex flex-col gap-gutter-xs">
                          <h3 className="font-headline text-headline-md">{topic.title}</h3>
                          <p className="text-pretty font-body text-body-md">{topic.description}</p>
                        </div>
                      </div>
                      <div
                        className={`flex items-center justify-between border-t pt-gutter-sm ${style.border} ${style.text}`}
                      >
                        <span className="font-label text-label-md">Test {topic.shortTitle.toLowerCase()}</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            <section id="how-it-works" aria-label="How it works and limits" className="flex flex-col gap-gutter-lg">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm uppercase text-rule-works">
                  How it works and limits
                </span>
                <h2 className="font-headline text-headline-lg text-light-on-surface">
                  What this app does, and what it does not
                </h2>
              </div>

              <div className="grid grid-cols-1 items-stretch gap-gutter-md md:grid-cols-6">
                {[
                  {
                    icon: <Brain className="h-5 w-5" aria-hidden="true" />,
                    iconStyle: "bg-topic-fractions-tint text-on-topic-fractions-tint",
                    span: "md:col-span-2",
                    title: "AI matches words to a fixed list",
                    body: "Your explanation is sorted into one of the listed methods. The AI never does the arithmetic.",
                  },
                  {
                    icon: <Calculator className="h-5 w-5" aria-hidden="true" />,
                    iconStyle: "bg-rule-works-tint text-on-rule-works-tint",
                    span: "md:col-span-2",
                    title: "Code checks the math",
                    body: "Ordinary code applies the method to 100 fixed problems and compares with the correct answer.",
                  },
                  {
                    icon: <Shapes className="h-5 w-5" aria-hidden="true" />,
                    iconStyle: "bg-topic-decimals-tint text-on-topic-decimals-tint",
                    span: "md:col-span-2",
                    title: "Three topics",
                    body: "Fractions, negative numbers, and decimals. Nothing else is covered.",
                  },
                  {
                    icon: <HelpCircle className="h-5 w-5" aria-hidden="true" />,
                    iconStyle: "bg-topic-negatives-tint text-on-topic-negatives-tint",
                    span: "md:col-span-3",
                    title: "The AI may mismatch",
                    body: "If it cannot tell which method you used, it asks you to explain again instead of guessing.",
                  },
                  {
                    icon: <LineChart className="h-5 w-5" aria-hidden="true" />,
                    iconStyle: "bg-rule-na-tint text-on-rule-na-tint",
                    span: "md:col-span-3",
                    title: "No evidence yet of long-term learning",
                    body: "The app shows where a method breaks. It has not been tested on whether it improves learning over time.",
                  },
                ].map((item) => (
                  <article
                    key={item.title}
                    className={`${CARD_SOFT} flex h-full flex-col gap-gutter-sm p-gutter-lg ${item.span}`}
                  >
                    <div className="flex items-center gap-gutter-sm">
                      <span
                        className={`flex h-9 w-9 items-center justify-center rounded ${item.iconStyle}`}
                      >
                        {item.icon}
                      </span>
                      <h3 className="font-title text-title-md text-light-on-surface">{item.title}</h3>
                    </div>
                    <p className="font-body text-body-md text-light-on-surface-variant">{item.body}</p>
                  </article>
                ))}
              </div>
            </section>
          </div>
        )}

        {step === "match" && topicId && (
          <article className={`${CARD_PRIMARY} flex flex-col gap-gutter-lg p-gutter-xl`}>
            <span className={`font-label text-label-sm uppercase ${topicStyle.text}`}>
              Reading your method · {TOPICS[topicId].title}
            </span>

            {matchState === "loading" && (
              <div className="flex items-center gap-3 font-body text-body-lg text-light-on-surface-variant" aria-live="polite">
                <Loader2 className="h-5 w-5 animate-spin text-rule-works" aria-hidden="true" />
                Reading the method you described…
              </div>
            )}

            {matchState === "unclear" && (
              <div className="flex flex-col gap-gutter-md" aria-live="polite">
                <h2 className="font-headline text-headline-lg text-light-on-surface">
                  We could not match that to a method
                </h2>
                <p className="max-w-prose font-body text-body-md text-light-on-surface-variant">
                  {matchFollowUp}
                </p>
                <div>
                  <PrimaryButton onClick={() => setStep("solve")}>
                    <RotateCcw className="h-4 w-4" aria-hidden="true" /> Explain again
                  </PrimaryButton>
                </div>
              </div>
            )}

            {matchState === "error" && (
              <div className="flex flex-col gap-gutter-md" aria-live="polite">
                <h2 className="font-headline text-headline-lg text-light-on-surface">
                  The method reader is unavailable
                </h2>
                <p className="max-w-prose font-body text-body-md text-light-on-surface-variant">
                  Something went wrong while reading your method. Retry, or pick the method you used
                  yourself.
                </p>
                {matchError && (
                  <p className="font-mono text-mono-sm text-light-on-surface-variant">{matchError}</p>
                )}
                <div>
                  <PrimaryButton onClick={identifyRule}>
                    <RotateCcw className="h-4 w-4" aria-hidden="true" /> Retry
                  </PrimaryButton>
                </div>
                <p className="font-label text-label-md text-light-on-surface">
                  Or choose the method you used:
                </p>
                <div className="grid gap-gutter-sm sm:grid-cols-2">
                  {RULES[topicId].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setRuleId(item.id);
                        setStep("confirm");
                      }}
                      className="flex h-full flex-col items-start justify-start gap-gutter-xs rounded border-2 border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-md text-left font-label text-label-md text-light-on-surface shadow-[0_2px_0_0_rgba(15,30,54,0.08)] transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-secondary"
                    >
                      <span className="font-label text-label-md">{item.title}</span>
                      <span className="font-body text-body-sm font-normal text-light-on-surface-variant">
                        {item.statement}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </article>
        )}

        {step === "solve" && startProblem && (
          <section className="grid grid-cols-1 items-start gap-gutter-xl lg:grid-cols-12">
            <div className="flex flex-col gap-gutter-lg lg:col-span-5">
              <article
                className={`flex flex-col items-center gap-gutter-md rounded-lg border-2 p-gutter-xl text-center ${topicStyle.tint} ${topicStyle.border} ${topicStyle.shadow}`}
              >
                <span
                  className={`rounded-full px-3 py-1 font-label text-label-sm uppercase ${topicStyle.solid}`}
                >
                  Solve the problem
                </span>
                <div className="flex w-full flex-col items-center justify-center gap-gutter-xs rounded-md border-2 border-light-outline-variant bg-light-surface-container-lowest px-gutter-lg py-gutter-xl">
                  <ProblemVisual problem={startProblem} />
                </div>
                <p className="text-pretty font-body text-body-md">
                  Simplify this problem, then write down the steps you used to get your answer.
                </p>
              </article>

              <aside className="flex flex-col gap-gutter-sm rounded-md border-2 border-highlight-gold bg-highlight-gold-tint p-gutter-lg text-on-highlight-gold-tint">
                <div className="flex items-center gap-gutter-sm">
                  <Lightbulb className="h-5 w-5" aria-hidden="true" />
                  <h2 className="font-title text-title-md">What counts as a method?</h2>
                </div>
                <p className="text-pretty font-body text-body-sm">
                  Write what you actually did—even if it feels like a shortcut—in your own words.
                </p>
              </aside>
            </div>

            <div className="lg:col-span-7">
              <article className={`${CARD_PRIMARY} flex flex-col gap-gutter-lg p-gutter-xl`}>
                <header className="flex flex-col gap-gutter-xs">
                  <h1 className="font-headline text-headline-md text-light-on-surface">
                    Bring your method
                  </h1>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    We will match your words to a rule, then test it on 100 problems.
                  </p>
                </header>

                <label className="flex w-full flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">Your answer</span>
                  <input
                    type="text"
                    inputMode="text"
                    value={startAnswer}
                    onChange={(event) => setStartAnswer(event.target.value)}
                    placeholder={answerPlaceholder(startProblem)}
                    className={`${FIELD} font-mono text-mono-md`}
                  />
                </label>

                <div className="flex w-full flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <label
                      htmlFor="method-input"
                      className="font-label text-label-md text-light-on-surface"
                    >
                      How did you get it?
                    </label>
                    <span className="font-mono text-mono-sm tabular-nums text-light-on-surface-variant">
                      {startReason.length}/500
                    </span>
                  </div>
                  <textarea
                    id="method-input"
                    value={startReason}
                    onChange={(event) => setStartReason(event.target.value)}
                    rows={5}
                    maxLength={500}
                    placeholder="Describe the steps in your own words."
                    className={`${FIELD} resize-y font-body text-body-md`}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-low p-gutter-md">
                  <span className="font-label text-label-sm uppercase text-light-on-surface-variant">
                    How results are marked
                  </span>
                  <div className="flex flex-wrap items-center gap-gutter-md">
                    <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-on-rule-works-tint">
                      <CheckCircle className="h-4 w-4 text-rule-works" aria-hidden="true" /> Rule works
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-on-rule-fails-tint">
                      <X className="h-4 w-4 text-rule-fails" aria-hidden="true" /> Rule fails
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-on-rule-na-tint">
                      <Minus className="h-4 w-4 text-rule-na" aria-hidden="true" /> Does not apply
                    </span>
                  </div>
                </div>

                <footer className="flex flex-wrap items-center justify-between gap-gutter-md border-t-2 border-light-surface-container pt-gutter-md">
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    No score. Just evidence.
                  </span>
                  <PrimaryButton
                    onClick={identifyRule}
                    disabled={!startAnswer.trim() || !startReason.trim()}
                  >
                    Continue <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </PrimaryButton>
                </footer>
              </article>
            </div>
          </section>
        )}

        {step === "confirm" && rule && startProblem && (
          <section className="grid grid-cols-1 items-start gap-gutter-xl lg:grid-cols-12">
            <aside className="flex flex-col gap-gutter-lg lg:col-span-5">
              <article
                className={`flex flex-col gap-gutter-md rounded-lg border-2 p-gutter-lg ${topicStyle.tint} ${topicStyle.border} ${topicStyle.shadow}`}
              >
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span
                    className={`rounded-full px-3 py-1 font-label text-label-sm uppercase ${topicStyle.solid}`}
                  >
                    Your starting work
                  </span>
                  <span
                    className={`rounded-sm border bg-light-surface-container-lowest px-3 py-1 font-mono text-mono-md tabular-nums ${topicStyle.border} ${topicStyle.text}`}
                  >
                    {formatProblem(startProblem)}
                  </span>
                </div>

                <div className="flex flex-col gap-gutter-xs rounded-md border-2 border-light-outline-variant bg-light-surface-container-lowest p-gutter-md">
                  <span className="font-label text-label-sm uppercase text-light-on-surface-variant">
                    What you wrote
                  </span>
                  <p className="font-body text-body-lg text-light-on-surface">{startReason}</p>
                </div>
              </article>
            </aside>

            <div className="lg:col-span-7">
              <article className={`${CARD_PRIMARY} flex flex-col gap-gutter-lg p-gutter-xl`}>
                <header className="flex flex-col gap-gutter-xs">
                  <span className={`font-label text-label-sm uppercase ${topicStyle.text}`}>
                    Confirm your method
                  </span>
                  <h1 className="font-headline text-headline-lg text-light-on-surface">
                    Is this your method?
                  </h1>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    We matched your words to this rule in our list. Check the worked step before we
                    test it.
                  </p>
                </header>

                <div className="flex flex-col gap-gutter-md rounded-md border-2 border-light-outline-variant bg-light-surface-container-low p-gutter-lg">
                  <div className="flex items-start justify-between gap-gutter-sm">
                    <div className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-sm uppercase text-light-on-surface-variant">
                        Rule in plain English
                      </span>
                      <h2 className="font-title text-title-lg text-light-on-surface">{rule.title}</h2>
                    </div>
                    <span className="shrink-0 rounded-full border border-light-outline-variant bg-light-surface-container px-2.5 py-1 font-mono text-mono-sm text-light-on-surface">
                      {rule.id}
                    </span>
                  </div>

                  <p className="font-body text-body-md text-light-on-surface-variant">
                    {rule.statement}
                  </p>

                  <div className="flex flex-col gap-gutter-sm rounded border-2 border-light-outline-variant bg-light-surface-container-lowest p-gutter-md">
                    <span className="font-label text-label-sm uppercase text-light-on-surface-variant">
                      One worked step
                    </span>
                    <p className="break-words font-mono text-mono-sm text-light-on-surface">
                      {WORKED_STEP[rule.id]}
                    </p>
                  </div>

                  <p className="break-words font-body text-body-sm text-light-on-surface-variant">
                    On {formatProblem(startProblem)}, this rule gives{" "}
                    <span className="font-mono font-bold text-light-on-surface">
                      {formatAnswer(startProblem, applyRule(rule.id, startProblem))}
                    </span>
                    .
                  </p>
                </div>

                <footer className="flex flex-wrap items-center justify-between gap-gutter-md border-t-2 border-light-surface-container pt-gutter-md">
                  <GhostButton
                    onClick={() => {
                      setStartReason("");
                      setStep("solve");
                    }}
                  >
                    <Edit className="h-4 w-4" aria-hidden="true" /> No, let me explain again
                  </GhostButton>
                  <PrimaryButton onClick={() => setStep("test")}>
                    <Check className="h-4 w-4" aria-hidden="true" /> Yes, that&rsquo;s my method
                  </PrimaryButton>
                </footer>
              </article>
            </div>
          </section>
        )}

        {step === "test" && rule && (
          <>
            {rule.kind === "sound" ? (
              <article className={`${CARD_PRIMARY} flex max-w-3xl flex-col gap-gutter-lg p-gutter-xl`}>
                <div
                  className="flex flex-col gap-gutter-sm rounded-md border-2 border-rule-works bg-rule-works-tint p-gutter-lg text-on-rule-works-tint"
                  aria-live="polite"
                >
                  <p className="inline-flex items-center gap-2 font-title text-title-lg">
                    <CheckCircle className="h-5 w-5 text-rule-works" aria-hidden="true" /> Your method
                    held on all these tests.
                  </p>
                  <p className="font-body text-body-sm">
                    A sound rule agrees with the correct answer on every problem. Showing it here is
                    evidence, not a guarantee forever.
                  </p>
                </div>
                <div>
                  <PrimaryButton onClick={() => setStep("transfer")}>
                    Continue to Transfer <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </PrimaryButton>
                </div>
              </article>
            ) : (
              COUNTEREXAMPLES[rule.id] && (
                <section className="grid grid-cols-1 items-start gap-gutter-xl lg:grid-cols-12">
                  <aside className="flex flex-col gap-gutter-lg lg:col-span-5">
                    <article className="flex flex-col gap-gutter-md rounded-lg border-2 border-highlight-gold bg-highlight-gold-tint p-gutter-lg text-on-highlight-gold-tint shadow-[0_5px_0_0_rgba(113,63,18,0.25)]">
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <span className="rounded-full border border-highlight-gold bg-light-surface-container-lowest px-3 py-1 font-label text-label-sm uppercase">
                          Method on trial
                        </span>
                        <Pill family="works">
                          <CheckCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span className="font-label text-label-sm">
                            {formatProblem(START_PROBLEMS[rule.topic])} worked
                          </span>
                        </Pill>
                      </div>

                      <div className="flex flex-col gap-gutter-xs rounded-md border-2 border-highlight-gold bg-light-surface-container-lowest p-gutter-md">
                        <span className="font-label text-label-sm uppercase text-light-on-surface-variant">
                          Your confirmed rule
                        </span>
                        <p className="font-title text-title-md text-light-on-surface">{rule.title}</p>
                      </div>

                      <p className="text-pretty font-body text-body-md">
                        Apply <strong>your exact rule</strong> to the new problem on the right—even if
                        you suspect it might give a strange answer.
                      </p>
                    </article>
                  </aside>

                  <div className="lg:col-span-7">
                    <article className={`${CARD_PRIMARY} flex flex-col gap-gutter-lg p-gutter-xl`}>
                      <div className="flex flex-col items-center gap-gutter-sm rounded-md border-2 border-light-outline-variant bg-light-surface-container-low p-gutter-lg text-center">
                        <span className="rounded-full bg-light-primary px-3 py-1 font-label text-label-sm uppercase text-light-on-primary">
                          Test problem
                        </span>
                        <div className="w-full rounded border-2 border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-lg">
                          <ProblemVisual problem={COUNTEREXAMPLES[rule.id]!} />
                        </div>
                        <p className="font-body text-body-md text-light-on-surface-variant">
                          Try YOUR method on a fresh problem, then reveal the correct answer.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-end gap-gutter-md">
                        <label className="flex min-w-[200px] flex-1 flex-col gap-gutter-xs">
                          <span className="font-label text-label-md text-light-on-surface">
                            Apply your method
                          </span>
                          <input
                            type="text"
                            value={testAnswer}
                            onChange={(event) => setTestAnswer(event.target.value)}
                            placeholder={answerPlaceholder(COUNTEREXAMPLES[rule.id]!)}
                            className={`${FIELD} font-mono text-mono-md`}
                          />
                        </label>

                        {!testRevealed && (
                          <button
                            type="button"
                            onClick={() => setTestRevealed(true)}
                            className={BTN_PRIMARY}
                          >
                            Reveal the correct answer
                          </button>
                        )}
                      </div>

                      {testRevealed && (
                        <div className="flex flex-col gap-gutter-md" aria-live="polite">
                          <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
                            <div className="flex flex-col gap-gutter-xs rounded-md border-2 border-rule-fails bg-rule-fails-tint p-gutter-md">
                              <div className="flex items-center justify-between">
                                <span className="font-label text-label-sm uppercase text-on-rule-fails-tint">
                                  Your method gives
                                </span>
                                <X className="h-4 w-4 text-rule-fails" aria-hidden="true" />
                              </div>
                              <span className="font-mono text-mono-lg-mobile tabular-nums text-on-rule-fails-tint">
                                {formatAnswer(
                                  COUNTEREXAMPLES[rule.id]!,
                                  applyRule(rule.id, COUNTEREXAMPLES[rule.id]!),
                                )}
                              </span>
                            </div>
                            <div className="flex flex-col gap-gutter-xs rounded-md border-2 border-rule-works bg-rule-works-tint p-gutter-md">
                              <div className="flex items-center justify-between">
                                <span className="font-label text-label-sm uppercase text-on-rule-works-tint">
                                  Correct answer
                                </span>
                                <CheckCircle className="h-4 w-4 text-rule-works" aria-hidden="true" />
                              </div>
                              <span className="font-mono text-mono-lg-mobile tabular-nums text-on-rule-works-tint">
                                {formatAnswer(
                                  COUNTEREXAMPLES[rule.id]!,
                                  correctAnswer(COUNTEREXAMPLES[rule.id]!),
                                )}
                              </span>
                            </div>
                          </div>

                          <p className="rounded-md border-2 border-light-outline-variant bg-light-surface-container-low p-gutter-md font-body text-body-sm text-light-on-surface-variant">
                            The method disagrees with the correct answer here, so this problem is a
                            counterexample. A method that fails once is not safe to rely on.
                          </p>

                          <div>
                            <PrimaryButton onClick={() => setStep("map")}>
                              See the full break map <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </PrimaryButton>
                          </div>
                        </div>
                      )}
                    </article>
                  </div>
                </section>
              )
            )}
          </>
        )}

        {step === "map" && rule && (
          <MapWorkspace
            ruleId={rule.id}
            next={
              <article
                className={`flex flex-col gap-gutter-md rounded-lg border-2 p-gutter-lg ${topicStyle.tint} ${topicStyle.border}`}
              >
                <div className="flex flex-col gap-gutter-xs">
                  <h2 className="font-title text-title-lg">Ready to fix your method?</h2>
                  <p className="font-body text-body-sm">
                    Rewrite your explanation to see a new 100-problem map with zero fails.
                  </p>
                </div>
                <PrimaryButton onClick={() => setStep("fix")}>
                  Rewrite my method <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </PrimaryButton>
              </article>
            }
          />
        )}

        {step === "fix" && rule && (
          <section className="grid grid-cols-1 items-start gap-gutter-xl lg:grid-cols-12">
            <div className="lg:col-span-6">
              <article className={`${CARD_PRIMARY} flex flex-col gap-gutter-lg p-gutter-xl`}>
                <header className="flex flex-col gap-gutter-xs">
                  <span className={`font-label text-label-sm uppercase ${topicStyle.text}`}>
                    Rewrite your method
                  </span>
                  <h1 className="font-headline text-headline-lg text-light-on-surface">
                    Rewrite the step that broke
                  </h1>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Look at the red squares on the map. Write a version of your method that would
                    survive them.
                  </p>
                </header>

                {!fixedSubmitted ? (
                  <div className="flex flex-col gap-gutter-lg">
                    <div className="flex w-full flex-col gap-gutter-xs">
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <label
                          htmlFor="fix-method"
                          className="font-label text-label-md text-light-on-surface"
                        >
                          My corrected method
                        </label>
                        <span className="font-mono text-mono-sm tabular-nums text-light-on-surface-variant">
                          {fixedMethod.length}/500
                        </span>
                      </div>
                      <textarea
                        id="fix-method"
                        value={fixedMethod}
                        onChange={(event) => {
                          setFixedMethod(event.target.value);
                          setFixedSubmitted(false);
                        }}
                        rows={4}
                        maxLength={500}
                        placeholder="Rewrite the rule so it no longer breaks."
                        className={`${FIELD} resize-y font-body text-body-md`}
                      />
                    </div>

                    <div>
                      <PrimaryButton
                        onClick={() => setFixedSubmitted(true)}
                        disabled={!fixedMethod.trim()}
                      >
                        See the new map
                      </PrimaryButton>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-gutter-md" aria-live="polite">
                    <div className="rounded-md border-2 border-light-outline-variant bg-light-surface-container-low p-gutter-md">
                      <p className="font-label text-label-sm uppercase text-light-on-surface-variant">
                        Your corrected method
                      </p>
                      <p className="mt-2 whitespace-pre-wrap font-body text-body-md text-light-on-surface">
                        {fixedMethod}
                      </p>
                    </div>
                    <GhostButton
                      onClick={() => {
                        setFixedSubmitted(false);
                      }}
                    >
                      <Edit className="h-4 w-4" aria-hidden="true" /> Rewrite again
                    </GhostButton>
                  </div>
                )}
              </article>
            </div>

            <div className="lg:col-span-6">
              {fixedSubmitted && (
                <MapWorkspace
                  ruleId={rule.id}
                  next={
                    <article className={`${CARD_SOFT} flex flex-col gap-gutter-md p-gutter-lg`}>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Rewriting your method does not change the evidence: the map still shows the
                        same real calculations. Check your new wording against the red squares. A
                        new rule that holds on all these tests is still no proof of mastery.
                      </p>
                      <PrimaryButton onClick={() => setStep("transfer")}>
                        Go to Transfer <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </PrimaryButton>
                    </article>
                  }
                />
              )}
            </div>
          </section>
        )}

        {step === "transfer" && topicId && (
          <section className="grid grid-cols-1 items-start gap-gutter-xl lg:grid-cols-12">
            <div className="flex flex-col gap-gutter-lg lg:col-span-5">
              <article
                className={`flex flex-col items-center gap-gutter-md rounded-lg border-2 p-gutter-xl text-center ${topicStyle.tint} ${topicStyle.border} ${topicStyle.shadow}`}
              >
                <span
                  className={`rounded-full px-3 py-1 font-label text-label-sm uppercase ${topicStyle.solid}`}
                >
                  Transfer problem
                </span>
                <div className="w-full rounded-md border-2 border-light-outline-variant bg-light-surface-container-lowest px-gutter-lg py-gutter-xl">
                  <ProblemVisual problem={TRANSFER_PROBLEMS[topicId]} />
                </div>
                <p className="text-pretty font-body text-body-md">
                  Use your method again on a problem you have not seen.
                </p>
              </article>

              <aside className={`${CARD_SOFT} flex items-start gap-gutter-sm p-gutter-lg`}>
                <Info className="h-5 w-5 shrink-0 text-light-on-surface-variant" aria-hidden="true" />
                <p className="text-pretty font-body text-body-sm text-light-on-surface-variant">
                  One right answer is a check, not a guarantee. Keep testing your shortcuts on new
                  problems.
                </p>
              </aside>
            </div>

            <div className="lg:col-span-7">
              <article className={`${CARD_PRIMARY} flex flex-col gap-gutter-lg p-gutter-xl`}>
                <header className="flex flex-col gap-gutter-xs">
                  <h1 className="font-headline text-headline-md text-light-on-surface">One new problem</h1>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Use your method again on a problem you have not seen.
                  </p>
                </header>

                <div className="flex flex-wrap items-end gap-gutter-md">
                  <label className="flex min-w-[200px] flex-1 flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-on-surface">Your answer</span>
                    <input
                      type="text"
                      value={transferAnswer}
                      onChange={(event) => {
                        setTransferAnswer(event.target.value);
                        setTransferChecked(false);
                      }}
                      placeholder={answerPlaceholder(TRANSFER_PROBLEMS[topicId])}
                      className={`${FIELD} font-mono text-mono-md`}
                    />
                  </label>

                  {!transferChecked && (
                    <PrimaryButton
                      onClick={() => setTransferChecked(true)}
                      disabled={!transferAnswer.trim()}
                    >
                      Check my answer
                    </PrimaryButton>
                  )}
                </div>

                {transferChecked && (
                  <div className="flex flex-col gap-gutter-md" aria-live="polite">
                    <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
                      <div className="flex flex-col gap-gutter-xs rounded-md border-2 border-light-outline-variant bg-light-surface-container-low p-gutter-md">
                        <span className="font-label text-label-sm uppercase text-light-on-surface-variant">
                          Your answer
                        </span>
                        <span className="font-mono text-mono-lg-mobile tabular-nums text-light-on-surface">
                          {transferAnswer.trim()}
                        </span>
                      </div>
                      <div className="flex flex-col gap-gutter-xs rounded-md border-2 border-rule-works bg-rule-works-tint p-gutter-md">
                        <span className="font-label text-label-sm uppercase text-on-rule-works-tint">
                          Correct answer
                        </span>
                        <span className="font-mono text-mono-lg-mobile tabular-nums text-on-rule-works-tint">
                          {formatAnswer(
                            TRANSFER_PROBLEMS[topicId],
                            correctAnswer(TRANSFER_PROBLEMS[topicId]),
                          )}
                        </span>
                      </div>
                    </div>

                    {(() => {
                      const verdict = gradeAnswer(TRANSFER_PROBLEMS[topicId], transferAnswer);
                      if (verdict === "correct") {
                        return (
                          <p className="rounded-md border-2 border-rule-works bg-rule-works-tint p-gutter-md font-body text-body-md font-semibold text-on-rule-works-tint">
                            That matches. A right answer on Transfer is not proof of mastery.
                          </p>
                        );
                      }
                      return (
                        <p className="rounded-md border-2 border-light-outline-variant bg-light-surface-container-low p-gutter-md font-body text-body-md text-light-on-surface-variant">
                          {verdict === "incorrect"
                            ? "That does not match the correct answer here. Re-read the break map and try again."
                            : "Compare your answer with the correct answer above."}{" "}
                          A right answer on Transfer is not proof of mastery.
                        </p>
                      );
                    })()}

                    <div>
                      <PrimaryButton onClick={reset}>
                        <RotateCcw className="h-4 w-4" aria-hidden="true" /> Test another rule
                      </PrimaryButton>
                    </div>
                  </div>
                )}
              </article>
            </div>
          </section>
        )}
      </main>

      <footer className="w-full border-t-2 border-light-outline-variant bg-light-surface-container-low">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-gutter-md px-gutter-md py-gutter-lg lg:px-gutter-lg">
          <p className="font-body text-body-sm text-light-on-surface">
            <strong className="font-label">Lucky?</strong> — a small reasoning lab for ages 13+.
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Ordinary code decides the math. AI only reads your words. Nothing saved.
          </p>
        </div>
      </footer>
    </div>
  );
}
