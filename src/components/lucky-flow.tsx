import { useState } from "react";
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Check,
  Divide,
  FlaskConical,
  Loader2,
  Minus,
  Play,
  RotateCcw,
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
      <p className="break-words py-2 text-center font-mono text-2xl font-medium tracking-tight sm:text-3xl">
        {formatProblem(problem)}
      </p>
    );
  }
  const value = problem.topic === "fractions" ? `${problem.numerator}/${problem.denominator}` : `${problem.a} − (${problem.b})`;
  return (
    <p className="break-words py-2 text-center font-mono text-3xl font-medium tracking-tight sm:text-4xl">
      {value}
    </p>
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
    works: "border-success/25 bg-success-soft text-success hover:border-success",
    fails: "border-failure/25 bg-failure-soft text-failure hover:border-failure",
    not_applicable: "border-border bg-muted text-muted-foreground hover:border-muted-foreground",
  };
  return (
    <div className="mx-auto grid w-full max-w-md grid-cols-10 gap-1.5" aria-label="100 fixed problems">
      {entries.map((entry) => {
        const selected = selectedId === entry.id;
        return (
          <button
            key={entry.id}
            type="button"
            aria-pressed={selected}
            aria-label={`${entry.id}: ${formatProblem(entry.problem)} — ${STATUS_LABELS[entry.status]}`}
            onClick={() => onSelect(entry.id)}
            className={`flex aspect-square items-center justify-center rounded-md border transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring ${cellStyles[entry.status]} ${
              selected ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : ""
            }`}
          >
            <StatusIcon status={entry.status} className="h-3 w-3" />
          </button>
        );
      })}
    </div>
  );
}

function MapPanel({ ruleId }: { ruleId: RuleId }) {
  const [entries] = useState(() => breakMap(ruleId));
  const [selectedId, setSelectedId] = useState(entries[0]?.id ?? "");

  const counts = {
    works: entries.filter((entry) => entry.status === "works").length,
    fails: entries.filter((entry) => entry.status === "fails").length,
    not_applicable: entries.filter((entry) => entry.status === "not_applicable").length,
  };
  const selected = entries.find((entry) => entry.id === selectedId) ?? entries[0];

  return (
    <div>
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            ["works", counts.works],
            ["fails", counts.fails],
            ["not_applicable", counts.not_applicable],
          ] as const
        ).map(([status, count]) => (
          <div
            key={status}
            className={`rounded-2xl border px-3 py-3 text-left ${
              status === "works"
                ? "border-success/30 bg-success-soft text-success"
                : status === "fails"
                  ? "border-failure/30 bg-failure-soft text-failure"
                  : "border-border bg-muted text-muted-foreground"
            }`}
          >
            <span className="block font-mono text-2xl font-medium">{count}</span>
            <span className="mt-1 block text-xs font-bold">{STATUS_LABELS[status]}</span>
          </div>
        ))}
      </div>

      <div className="mt-4">
        <BreakMapGrid entries={entries} selectedId={selectedId} onSelect={setSelectedId} />
      </div>
      <p className="mt-3 text-xs leading-5 text-muted-foreground">
        100 fixed problems, same order every time. Tap any square to inspect the calculation.
      </p>

      {selected && (
        <div className="mt-4 rounded-2xl border border-border bg-secondary/55 p-4" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-sm font-medium">{selected.id}</p>
            <span className="text-sm font-bold">{STATUS_LABELS[selected.status]}</span>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div className="min-w-0 rounded-xl border border-border bg-background p-3">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Problem</p>
              <p className="mt-1.5 break-words font-mono text-lg font-medium">{formatProblem(selected.problem)}</p>
            </div>
            <div className="min-w-0 rounded-xl border border-border bg-background p-3">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Rule gives</p>
              <p className="mt-1.5 break-words font-mono text-lg font-medium">
                {formatAnswer(selected.problem, selected.actual)}
              </p>
            </div>
            <div className="min-w-0 rounded-xl border border-border bg-background p-3">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Correct answer</p>
              <p className="mt-1.5 break-words font-mono text-lg font-medium">
                {formatAnswer(selected.problem, selected.expected)}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-7">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-success">{title}</p>
      <div className="mt-4">{children}</div>
    </div>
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
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center justify-center gap-2 rounded-xl bg-foreground px-5 py-3 text-sm font-bold text-background transition-colors hover:bg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}

function GhostButton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-3 text-sm font-bold text-foreground transition-colors hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {children}
    </button>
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

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/80 bg-background">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <button
            type="button"
            onClick={reset}
            aria-label="Lucky? home"
            className="inline-flex items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-foreground font-mono text-2xl font-medium text-background">
              ?
            </span>
            <span className="text-2xl font-extrabold tracking-tight">Lucky?</span>
          </button>
          <div className="flex items-center gap-2 text-right text-xs font-semibold text-muted-foreground sm:text-sm">
            <ShieldCheck className="h-5 w-5 shrink-0 text-success" aria-hidden="true" />
            <span>
              No sign-up.
              <br className="sm:hidden" /> No personal data.
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14">
        {demo && (
          <div className="mb-6 rounded-2xl border border-border bg-secondary/55 px-4 py-3">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-success">
              Prepared example
            </p>
            <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
              60-second walkthrough of the 16/64 story. A saved explanation is used, so no AI is
              called here.
            </p>
          </div>
        )}

        {step !== "home" && (
          <div className="mb-6 flex items-center justify-between gap-3">
            <GhostButton
              onClick={() => {
                if (step === "solve") setStep("home");
                else if (step === "match") setStep("solve");
                else if (step === "confirm") setStep("solve");
                else if (step === "test") setStep("confirm");
                else if (step === "map") setStep("test");
                else if (step === "fix") setStep("map");
                else if (step === "transfer") setStep(rule?.kind === "sound" ? "test" : "fix");
              }}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
            </GhostButton>
            {rule && (
              <span className="font-mono text-xs text-muted-foreground">
                {rule.id} · {rule.title}
              </span>
            )}
          </div>
        )}

        {step === "home" && (
          <div className="space-y-14">
            <section className="max-w-3xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
                <FlaskConical className="h-4 w-4 text-success" aria-hidden="true" />
                A tiny lab for mathematical shortcuts
              </span>
              <h1 className="mt-6 text-balance text-4xl font-extrabold leading-[1.08] tracking-[-0.03em] sm:text-5xl">
                You got it right. Would your method <span className="text-success">still work?</span>
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-8 text-muted-foreground">
                A correct answer can be luck. Pick a topic, bring your method, and find out where it
                holds and where it breaks.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <GhostButton onClick={startDemo}>
                  <Play className="h-4 w-4" aria-hidden="true" /> Watch a 60-second example
                </GhostButton>
                <span className="rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Prepared example · no AI
                </span>
              </div>
            </section>

            <section aria-label="Choose a topic">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-success">Choose a topic</p>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
                Three topics. One question.
              </h2>
              <div className="mt-6 grid gap-4 md:grid-cols-3">
                {TOPIC_LIST.map((topic) => (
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
                    className="flex h-full flex-col rounded-2xl border border-border bg-card p-5 text-left transition-colors hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary">
                        <TopicIcon topic={topic.id} />
                      </span>
                      <span className="font-mono text-sm text-muted-foreground">{topic.number}</span>
                    </div>
                    <span className="mt-5 block text-xl font-extrabold">{topic.title}</span>
                    <span className="mt-2 block flex-1 text-sm leading-6 text-muted-foreground">
                      {topic.description}
                    </span>
                  </button>
                ))}
              </div>
            </section>

            <section aria-label="How it works and limits">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-success">
                How it works and limits
              </p>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
                What this app does, and what it does not
              </h2>
              <ul className="mt-6 grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  {
                    title: "AI matches words to a fixed list",
                    body: "Your explanation is sorted into one of the listed methods. The AI never does the arithmetic.",
                  },
                  {
                    title: "Code checks the math",
                    body: "Ordinary code applies the method to 100 fixed problems and compares with the correct answer.",
                  },
                  {
                    title: "Three topics",
                    body: "Fractions, negative numbers, and decimals. Nothing else is covered.",
                  },
                  {
                    title: "The AI may mismatch",
                    body: "If it cannot tell which method you used, it asks you to explain again instead of guessing.",
                  },
                  {
                    title: "No evidence yet of long-term learning",
                    body: "The app shows where a method breaks. It has not been tested on whether it improves learning over time.",
                  },
                ].map((item, index) => (
                  <li
                    key={item.title}
                    className="flex h-full flex-col rounded-2xl border border-border bg-card p-5"
                  >
                    <span className="font-mono text-xs font-bold text-success">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <p className="mt-3 text-sm font-bold leading-6">{item.title}</p>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.body}</p>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}

        {step === "match" && topicId && (
          <SectionCard title={`Reading your method · ${TOPICS[topicId].title}`}>
            {matchState === "loading" && (
              <div className="flex items-center gap-3 text-base text-muted-foreground" aria-live="polite">
                <Loader2 className="h-5 w-5 animate-spin text-success" aria-hidden="true" />
                Reading the method you described…
              </div>
            )}

            {matchState === "unclear" && (
              <div aria-live="polite">
                <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                  We could not match that to a method
                </h2>
                <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">{matchFollowUp}</p>
                <div className="mt-6">
                  <PrimaryButton onClick={() => setStep("solve")}>
                    <RotateCcw className="h-4 w-4" aria-hidden="true" /> Explain again
                  </PrimaryButton>
                </div>
              </div>
            )}

            {matchState === "error" && (
              <div aria-live="polite">
                <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                  The method reader is unavailable
                </h2>
                <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">
                  Something went wrong while reading your method. Retry, or pick the method you used
                  yourself.
                </p>
                {matchError && <p className="mt-2 text-xs text-muted-foreground">{matchError}</p>}
                <div className="mt-5">
                  <PrimaryButton onClick={identifyRule}>
                    <RotateCcw className="h-4 w-4" aria-hidden="true" /> Retry
                  </PrimaryButton>
                </div>
                <p className="mt-7 text-sm font-bold">Or choose the method you used:</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {RULES[topicId].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setRuleId(item.id);
                        setStep("confirm");
                      }}
                      className="rounded-2xl border border-border bg-background px-4 py-4 text-left transition-colors hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <span className="block text-sm font-bold leading-5">{item.title}</span>
                      <span className="mt-1.5 block text-sm leading-6 text-muted-foreground">
                        {item.statement}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </SectionCard>
        )}

        {step === "solve" && startProblem && (
          <SectionCard title="Solve the problem">
            <div className="rounded-2xl border border-border bg-background px-4 py-5">
              <ProblemVisual problem={startProblem} />
            </div>
            <div className="mt-5 grid gap-5">
              <label className="block">
                <span className="text-sm font-bold">Your answer</span>
                <input
                  type="text"
                  inputMode="text"
                  value={startAnswer}
                  onChange={(event) => setStartAnswer(event.target.value)}
                  placeholder={answerPlaceholder(startProblem)}
                  className="mt-2 w-full rounded-xl border border-input bg-background px-4 py-3 font-mono text-base focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                />
              </label>
              <label className="block">
                <span className="text-sm font-bold">How did you get it?</span>
                <textarea
                  value={startReason}
                  onChange={(event) => setStartReason(event.target.value)}
                  rows={4}
                  maxLength={500}
                  placeholder="Describe the steps in your own words."
                  className="mt-2 w-full rounded-xl border border-input bg-background px-4 py-3 text-base focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                />
              </label>
              <p className="-mt-3 text-right text-xs text-muted-foreground">{startReason.length}/500</p>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <PrimaryButton onClick={identifyRule} disabled={!startAnswer.trim() || !startReason.trim()}>
                Continue <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </PrimaryButton>
              <span className="text-sm font-semibold text-muted-foreground">No score. Just evidence.</span>
            </div>
          </SectionCard>
        )}

        {step === "confirm" && rule && startProblem && (
          <SectionCard title="Confirm your method">
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Is this your method?</h2>
            <div className="mt-5 rounded-2xl border border-border bg-secondary/55 p-5">
              <p className="text-sm font-bold">{rule.title}</p>
              <p className="mt-2 text-base leading-7 text-muted-foreground">{rule.statement}</p>
              <div className="mt-4 rounded-xl border border-border bg-background p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">One worked step</p>
                <p className="mt-2 break-words font-mono text-sm leading-6">{WORKED_STEP[rule.id]}</p>
              </div>
              <p className="mt-4 break-words text-sm text-muted-foreground">
                On {formatProblem(startProblem)}, this rule gives{" "}
                <span className="font-mono font-bold text-foreground">
                  {formatAnswer(startProblem, applyRule(rule.id, startProblem))}
                </span>
                .
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <PrimaryButton onClick={() => setStep("test")}>
                <Check className="h-4 w-4" aria-hidden="true" /> Yes, that&rsquo;s my method
              </PrimaryButton>
              <GhostButton
                onClick={() => {
                  setStartReason("");
                  setStep("solve");
                }}
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" /> No, let me explain again
              </GhostButton>
            </div>
          </SectionCard>
        )}

        {step === "test" && rule && (
          <SectionCard title="Test your method">
            {rule.kind === "sound" ? (
              <div>
                <div className="rounded-2xl border border-success/30 bg-success-soft p-5" aria-live="polite">
                  <p className="inline-flex items-center gap-2 text-lg font-extrabold text-success">
                    <Check className="h-5 w-5" aria-hidden="true" /> Your method held on all these tests.
                  </p>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">
                    A sound rule agrees with the correct answer on every problem. Showing it here is
                    evidence, not a guarantee forever.
                  </p>
                </div>
                <div className="mt-6">
                  <PrimaryButton onClick={() => setStep("transfer")}>
                    Continue to Transfer <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </PrimaryButton>
                </div>
              </div>
            ) : (
              COUNTEREXAMPLES[rule.id] && (
                <div>
                  <p className="text-base leading-7 text-muted-foreground">
                    Try YOUR method on a fresh problem, then reveal the correct answer.
                  </p>
                  <div className="mt-4 rounded-2xl border border-border bg-background px-4 py-5">
                    <ProblemVisual problem={COUNTEREXAMPLES[rule.id]!} />
                  </div>

                  <div className="mt-5">
                    <label className="block">
                      <span className="text-sm font-bold">Apply your method</span>
                      <input
                        type="text"
                        value={testAnswer}
                        onChange={(event) => setTestAnswer(event.target.value)}
                        placeholder={answerPlaceholder(COUNTEREXAMPLES[rule.id]!)}
                        className="mt-2 w-full rounded-xl border border-input bg-background px-4 py-3 font-mono text-base focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                      />
                    </label>
                  </div>

                  {!testRevealed ? (
                    <div className="mt-5">
                      <PrimaryButton onClick={() => setTestRevealed(true)}>
                        Reveal the correct answer
                      </PrimaryButton>
                    </div>
                  ) : (
                    <div className="mt-5" aria-live="polite">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-2xl border border-failure/30 bg-failure-soft p-4">
                          <p className="text-xs font-bold uppercase tracking-wider text-failure">
                            Your method gives
                          </p>
                          <p className="mt-2 break-words font-mono text-2xl font-medium text-failure">
                            {formatAnswer(COUNTEREXAMPLES[rule.id]!, applyRule(rule.id, COUNTEREXAMPLES[rule.id]!))}
                          </p>
                        </div>
                        <div className="rounded-2xl border border-success/30 bg-success-soft p-4">
                          <p className="text-xs font-bold uppercase tracking-wider text-success">
                            Correct answer
                          </p>
                          <p className="mt-2 break-words font-mono text-2xl font-medium text-success">
                            {formatAnswer(COUNTEREXAMPLES[rule.id]!, correctAnswer(COUNTEREXAMPLES[rule.id]!))}
                          </p>
                        </div>
                      </div>
                      <p className="mt-4 rounded-2xl border border-border bg-background p-4 text-sm leading-6 text-muted-foreground">
                        The method disagrees with the correct answer here, so this problem is a
                        counterexample. A method that fails once is not safe to rely on.
                      </p>
                      <div className="mt-5">
                        <PrimaryButton onClick={() => setStep("map")}>
                          See the full break map <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </PrimaryButton>
                      </div>
                    </div>
                  )}
                </div>
              )
            )}
          </SectionCard>
        )}

        {step === "map" && rule && (
          <SectionCard title="Break map">
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Every problem, marked by real calculation
            </h2>
            <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">
              Green agrees with the correct answer, red disagrees, and grey means the rule cannot be
              used there. Counts come straight from the calculation.
            </p>
            <div className="mt-5">
              <MapPanel ruleId={rule.id} />
            </div>
            <div className="mt-6">
              <PrimaryButton onClick={() => setStep("fix")}>
                Rewrite my method <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </PrimaryButton>
            </div>
          </SectionCard>
        )}

        {step === "fix" && rule && (
          <SectionCard title="Fix your method">
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Rewrite the step that broke
            </h2>
            <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">
              Look at the red squares above. Write a version of your method that would survive them.
            </p>
            <label className="mt-5 block">
              <span className="text-sm font-bold">My corrected method</span>
              <textarea
                value={fixedMethod}
                onChange={(event) => {
                  setFixedMethod(event.target.value);
                  setFixedSubmitted(false);
                }}
                rows={4}
                placeholder="Rewrite the rule so it no longer breaks."
                className="mt-2 w-full rounded-xl border border-input bg-background px-4 py-3 text-base focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
              />
            </label>

            {!fixedSubmitted ? (
              <div className="mt-5">
                <PrimaryButton onClick={() => setFixedSubmitted(true)} disabled={!fixedMethod.trim()}>
                  See the new map
                </PrimaryButton>
              </div>
            ) : (
              <div className="mt-6" aria-live="polite">
                <div className="rounded-2xl border border-border bg-secondary/55 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Your corrected method</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{fixedMethod}</p>
                </div>
                <div className="mt-5">
                  <MapPanel ruleId={rule.id} />
                </div>
                <p className="mt-4 rounded-2xl border border-border bg-background p-4 text-sm leading-6 text-muted-foreground">
                  Rewriting your method does not change the evidence: the map still shows the same
                  real calculations. Check your new wording against the red squares.
                </p>
                <div className="mt-5">
                  <PrimaryButton onClick={() => setStep("transfer")}>
                    Go to Transfer <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </PrimaryButton>
                </div>
              </div>
            )}
          </SectionCard>
        )}

        {step === "transfer" && topicId && (
          <SectionCard title="Transfer">
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">One new problem</h2>
            <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">
              Use your method again on a problem you have not seen.
            </p>
            <div className="mt-4 rounded-2xl border border-border bg-background px-4 py-5">
              <ProblemVisual problem={TRANSFER_PROBLEMS[topicId]} />
            </div>
            <label className="mt-5 block">
              <span className="text-sm font-bold">Your answer</span>
              <input
                type="text"
                value={transferAnswer}
                onChange={(event) => {
                  setTransferAnswer(event.target.value);
                  setTransferChecked(false);
                }}
                placeholder={answerPlaceholder(TRANSFER_PROBLEMS[topicId])}
                className="mt-2 w-full rounded-xl border border-input bg-background px-4 py-3 font-mono text-base focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
              />
            </label>

            {!transferChecked ? (
              <div className="mt-5">
                <PrimaryButton onClick={() => setTransferChecked(true)} disabled={!transferAnswer.trim()}>
                  Check my answer
                </PrimaryButton>
              </div>
            ) : (
              <div className="mt-5" aria-live="polite">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-border bg-secondary/55 p-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Your answer</p>
                    <p className="mt-2 break-words font-mono text-2xl font-medium">{transferAnswer.trim()}</p>
                  </div>
                  <div className="rounded-2xl border border-success/30 bg-success-soft p-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-success">Correct answer</p>
                    <p className="mt-2 break-words font-mono text-2xl font-medium text-success">
                      {formatAnswer(TRANSFER_PROBLEMS[topicId], correctAnswer(TRANSFER_PROBLEMS[topicId]))}
                    </p>
                  </div>
                </div>
                {(() => {
                  const verdict = gradeAnswer(TRANSFER_PROBLEMS[topicId], transferAnswer);
                  if (verdict === "correct") {
                    return (
                      <p className="mt-4 rounded-2xl border border-success/30 bg-success-soft p-4 text-sm font-semibold leading-6 text-success">
                        That matches. A right answer on Transfer is not proof of mastery.
                      </p>
                    );
                  }
                  return (
                    <p className="mt-4 rounded-2xl border border-border bg-background p-4 text-sm leading-6 text-muted-foreground">
                      {verdict === "incorrect"
                        ? "That does not match the correct answer here. Re-read the break map and try again."
                        : "Compare your answer with the correct answer above."}{" "}
                      A right answer on Transfer is not proof of mastery.
                    </p>
                  );
                })()}
                <div className="mt-5 flex flex-wrap gap-3">
                  <PrimaryButton onClick={reset}>
                    <RotateCcw className="h-4 w-4" aria-hidden="true" /> Test another rule
                  </PrimaryButton>
                </div>
              </div>
            )}
          </SectionCard>
        )}
      </main>

      <footer className="border-t border-border bg-background">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-5 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>
            <span className="font-extrabold text-foreground">Lucky?</span> — a small reasoning lab for ages 13+.
          </p>
          <p>Ordinary code decides the math. AI only reads your words. Nothing saved.</p>
        </div>
      </footer>
    </div>
  );
}
