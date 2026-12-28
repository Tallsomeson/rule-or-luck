import { useMemo, useState } from "react";
import { Check, Lightbulb, Minus, Search, X } from "lucide-react";

import type { RuleContent } from "@/lib/lucky-content";
import {
  breakMap,
  formatAnswer,
  formatDecimal,
  formatProblem,
  type BreakMapEntry,
  type Problem,
  type RuleStatus,
} from "@/lib/lucky-rules";

type Filter = "all" | RuleStatus;

const STATUS_LABELS: Record<RuleStatus, string> = {
  works: "Works",
  fails: "Fails",
  not_applicable: "Not applicable",
};

function StatusIcon({ status, className = "h-4 w-4" }: { status: RuleStatus; className?: string }) {
  if (status === "works") return <Check className={className} aria-hidden="true" />;
  if (status === "fails") return <X className={className} aria-hidden="true" />;
  return <Minus className={className} aria-hidden="true" />;
}

function StatusBadge({ status }: { status: RuleStatus }) {
  const styles: Record<RuleStatus, string> = {
    works: "border-success/30 bg-success-soft text-success",
    fails: "border-failure/30 bg-failure-soft text-failure",
    not_applicable: "border-border bg-muted text-muted-foreground",
  };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${styles[status]}`}>
      <StatusIcon status={status} />
      {STATUS_LABELS[status]}
    </span>
  );
}

function Fraction({ numerator, denominator }: { numerator: number; denominator: number }) {
  return (
    <span className="inline-flex flex-col items-center font-mono font-medium leading-none">
      <span>{numerator}</span>
      <span className="my-1.5 h-0.5 w-9 bg-current" aria-hidden="true" />
      <span>{denominator}</span>
    </span>
  );
}

function ProblemVisual({ problem }: { problem: Problem }) {
  if (problem.topic === "fractions") {
    return (
      <div className="flex items-center justify-center py-2 text-4xl sm:text-5xl">
        <Fraction numerator={problem.numerator} denominator={problem.denominator} />
      </div>
    );
  }
  if (problem.topic === "negative") {
    return (
      <div className="flex items-center justify-center py-4 font-mono text-3xl font-medium tracking-tight sm:text-4xl">
        {problem.a} − ({problem.b})
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 py-4 font-mono text-3xl font-medium tracking-tight sm:text-4xl">
      <span>{formatDecimal(problem.left, problem.leftPlaces)}</span>
      <span className="font-sans text-sm font-bold uppercase tracking-widest text-muted-foreground">vs</span>
      <span>{formatDecimal(problem.right, problem.rightPlaces)}</span>
    </div>
  );
}

function explanationFor(rule: RuleContent, entry: BreakMapEntry) {
  if (entry.status === "not_applicable") {
    if (rule.id === "F_CANCEL") {
      return "No digit matches in the four allowed positions, so this shortcut cannot be used on this problem.";
    }
    return "This shortcut only applies when both starting numbers are negative. That condition is not met here.";
  }
  if (entry.status === "fails") {
    if (
      rule.id === "F_CANCEL" &&
      typeof entry.actual === "object" &&
      entry.actual !== null &&
      entry.actual.denominator === 0
    ) {
      return "Cancelling leaves 0 in the denominator. A fraction with denominator 0 is undefined, so this is a counterexample.";
    }
    return `The rule gives ${formatAnswer(entry.problem, entry.actual)}, but the correct answer is ${formatAnswer(entry.problem, entry.expected)}. This problem is a counterexample.`;
  }
  if (rule.kind === "shortcut") {
    return "The shortcut matches the correct answer here. One success is not proof that it will work on the next problem.";
  }
  return `${rule.why} The rule and the correct calculation agree here, as they do throughout this map.`;
}

export function RuleExplorer({ rule }: { rule: RuleContent }) {
  const entries = useMemo(() => breakMap(rule.id), [rule.id]);
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedId, setSelectedId] = useState(entries[0]?.id ?? "");

  const counts = useMemo(
    () => ({
      works: entries.filter((entry) => entry.status === "works").length,
      fails: entries.filter((entry) => entry.status === "fails").length,
      not_applicable: entries.filter((entry) => entry.status === "not_applicable").length,
    }),
    [entries],
  );
  const visibleEntries = filter === "all" ? entries : entries.filter((entry) => entry.status === filter);
  const selectedEntry = visibleEntries.find((entry) => entry.id === selectedId) ?? visibleEntries[0];

  const filters: { id: Filter; label: string; count: number }[] = [
    { id: "all", label: "All problems", count: entries.length },
    { id: "works", label: "Works", count: counts.works },
    { id: "fails", label: "Fails", count: counts.fails },
    { id: "not_applicable", label: "Not applicable", count: counts.not_applicable },
  ];

  function selectFilter(next: Filter) {
    setFilter(next);
    const first = next === "all" ? entries[0] : entries.find((entry) => entry.status === next);
    if (first) setSelectedId(first.id);
  }

  function showCounterexample() {
    const failure = entries.find((entry) => entry.status === "fails");
    if (failure) {
      setFilter("fails");
      setSelectedId(failure.id);
    }
  }

  if (!selectedEntry) return null;

  return (
    <div className="min-w-0">
      <div className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ${
                  rule.kind === "sound" ? "bg-success-soft text-success" : "bg-secondary text-secondary-foreground"
                }`}
              >
                {rule.kind === "sound" ? "Sound rule" : "Shortcut to test"}
              </span>
              <span className="font-mono text-xs text-muted-foreground">{rule.id}</span>
            </div>
            <h3 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{rule.title}</h3>
            <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">{rule.statement}</p>
          </div>
          {counts.fails > 0 && (
            <button
              type="button"
              onClick={showCounterexample}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-failure/30 bg-failure-soft px-4 py-3 text-sm font-bold text-failure transition-colors hover:bg-failure hover:text-failure-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              Show a counterexample
            </button>
          )}
        </div>

        <div className="mt-7 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {filters.map((item) => {
            const selected = filter === item.id;
            const styles: Record<Filter, string> = {
              all: selected ? "border-foreground bg-foreground text-background" : "border-border bg-background text-foreground",
              works: selected
                ? "border-success bg-success text-success-foreground"
                : "border-success/25 bg-success-soft text-success",
              fails: selected
                ? "border-failure bg-failure text-failure-foreground"
                : "border-failure/25 bg-failure-soft text-failure",
              not_applicable: selected
                ? "border-muted-foreground bg-muted-foreground text-background"
                : "border-border bg-muted text-muted-foreground",
            };
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={selected}
                disabled={item.id !== "all" && item.count === 0}
                onClick={() => selectFilter(item.id)}
                className={`rounded-2xl border px-3 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40 ${styles[item.id]}`}
              >
                <span className="block font-mono text-2xl font-medium">{item.count}</span>
                <span className="mt-1 block text-xs font-bold">{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-bold">100 fixed problems</p>
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
            {(["works", "fails", "not_applicable"] as const).map((status) => (
              <span key={status} className="inline-flex items-center gap-1.5">
                <StatusIcon status={status} className="h-3.5 w-3.5" />
                {STATUS_LABELS[status]}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-10" aria-label="100 fixed problems">
          {visibleEntries.map((entry) => {
            const selected = selectedEntry.id === entry.id;
            const cellStyles: Record<RuleStatus, string> = {
              works: "border-success/25 bg-success-soft text-success hover:border-success",
              fails: "border-failure/25 bg-failure-soft text-failure hover:border-failure",
              not_applicable: "border-border bg-muted text-muted-foreground hover:border-muted-foreground",
            };
            return (
              <button
                key={entry.id}
                type="button"
                aria-pressed={selected}
                aria-label={`${entry.id}: ${formatProblem(entry.problem)} — ${STATUS_LABELS[entry.status]}`}
                onClick={() => setSelectedId(entry.id)}
                className={`flex aspect-square items-center justify-center rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring ${cellStyles[entry.status]} ${
                  selected ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : ""
                }`}
              >
                <StatusIcon status={entry.status} className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-xs leading-5 text-muted-foreground">
          Same problems, same order, every time. Select any square to inspect the calculation.
        </p>
      </div>

      <div className="mt-5 rounded-3xl border border-border bg-secondary/55 p-5 sm:p-7" aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">Selected problem</p>
            <p className="mt-1 font-mono text-sm font-medium">{selectedEntry.id}</p>
          </div>
          <StatusBadge status={selectedEntry.status} />
        </div>

        <div className="mt-5 grid gap-5 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] md:items-center">
          <div className="rounded-2xl border border-border bg-background px-4 py-5">
            <ProblemVisual problem={selectedEntry.problem} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-border bg-background p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Rule gives</p>
              <p className="mt-2 break-words font-mono text-xl font-medium sm:text-2xl">
                {formatAnswer(selectedEntry.problem, selectedEntry.actual)}
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-background p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Correct answer</p>
              <p className="mt-2 break-words font-mono text-xl font-medium sm:text-2xl">
                {formatAnswer(selectedEntry.problem, selectedEntry.expected)}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5 flex gap-3 rounded-2xl border border-border bg-background p-4">
          <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm leading-6 text-muted-foreground">{explanationFor(rule, selectedEntry)}</p>
        </div>
      </div>
    </div>
  );
}
