import { useState } from "react";
import { ClipboardCheck, Download, Loader2, Play, ShieldQuestion, TriangleAlert } from "lucide-react";

import {
  buildCsv,
  classify,
  parseRows,
  summarize,
  type EvaluatedRow,
  type RowStatus,
} from "@/lib/evaluate";
import { evaluateRowsFn, type EvaluateRequestRow } from "@/lib/evaluate.functions";

const FORMAT_HINT =
  "One row per line: topic, student_answer, explanation, expected_rule. Commas inside a field must be wrapped in double quotes; tabs also work.";

const STATUS_LABELS: Record<RowStatus, string> = {
  correct: "Correct",
  "wrong-rule": "Wrong rule",
  unclear: "UNCLEAR",
  error: "Error",
};

const STATUS_STYLES: Record<RowStatus, string> = {
  correct: "border-success/30 bg-success-soft text-success",
  "wrong-rule": "border-failure/30 bg-failure-soft text-failure",
  unclear: "border-border bg-muted text-muted-foreground",
  error: "border-failure/30 bg-background text-failure",
};

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-7">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-success">{title}</p>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function EvaluatePage() {
  const [input, setInput] = useState("");
  const [rows, setRows] = useState<EvaluatedRow[] | null>(null);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState("");

  async function run() {
    const parsed = parseRows(input);
    if (parsed.length === 0) {
      setRunError("Nothing to run yet: paste at least one row.");
      setRows(null);
      return;
    }

    setRunning(true);
    setRunError("");
    try {
      const runnable = parsed.filter(
        (row) => !row.problem && row.topicId && row.expectedRule,
      );
      const payload: EvaluateRequestRow[] = runnable.map((row) => ({
        topicId: row.topicId as EvaluateRequestRow["topicId"],
        studentAnswer: row.studentAnswer,
        explanation: row.explanation,
      }));

      const response = payload.length ? await evaluateRowsFn({ data: { rows: payload } }) : [];

      let cursor = 0;
      const evaluated: EvaluatedRow[] = parsed.map((row) => {
        if (row.problem || !row.topicId || !row.expectedRule) {
          return {
            ...row,
            matcher: { kind: "skipped" },
            baseline: { kind: "skipped" },
            status: "error",
            error: row.problem,
          };
        }
        const result = response[cursor];
        cursor += 1;
        const matcher = result?.matcher ?? { kind: "error" as const, message: "No response" };
        const baseline = result?.baseline ?? { kind: "error" as const, message: "No response" };
        return {
          ...row,
          matcher,
          baseline,
          status: classify(matcher, row.expectedRule),
          error: matcher.kind === "error" ? matcher.message : null,
        };
      });

      setRows(evaluated);
    } catch (error) {
      setRunError(error instanceof Error ? error.message : "Evaluation failed");
      setRows(null);
    } finally {
      setRunning(false);
    }
  }

  function exportCsv() {
    if (!rows || rows.length === 0) return;
    const blob = new Blob([buildCsv(rows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `lucky-evaluation-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  const summary = rows ? summarize(rows) : null;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/80 bg-background">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <a
            href="/"
            className="inline-flex items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-foreground font-mono text-2xl font-medium text-background">
              ?
            </span>
            <span className="text-2xl font-extrabold tracking-tight">Lucky?</span>
          </a>
          <span className="rounded-full border border-border bg-background px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
            Internal · unlinked
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-5 py-10 sm:px-8 sm:py-14">
        <section>
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
            <ClipboardCheck className="h-4 w-4 text-success" aria-hidden="true" />
            Matcher evaluation
          </span>
          <h1 className="mt-6 max-w-3xl text-3xl font-extrabold leading-[1.1] tracking-[-0.02em] sm:text-4xl">
            Does the matcher read methods better than a plain sound/unsound guess?
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-7 text-muted-foreground">
            Paste rows of <span className="font-mono">topic, student_answer, explanation, expected_rule</span>.
            Each row runs through the matcher and a baseline that simply asks the same model
            &ldquo;Is this reasoning sound? yes/no&rdquo;. Rows are graded correct, wrong rule, or UNCLEAR,
            and every error is listed. Nothing is prefilled.
          </p>
        </section>

        <Panel title="Paste rows">
          <label className="block">
            <span className="sr-only">Paste rows</span>
            <textarea
              aria-label="Paste rows"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              rows={8}
              spellCheck={false}
              placeholder={"fractions, 1/4, I cancel the matching 6 from top and bottom., F_CANCEL"}
              className="w-full rounded-2xl border border-input bg-background px-4 py-3 font-mono text-sm leading-6 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
            />
          </label>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">{FORMAT_HINT}</p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={run}
              disabled={running}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-foreground px-5 py-3 text-sm font-bold text-background transition-colors hover:bg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40"
            >
              {running ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="h-4 w-4" aria-hidden="true" />
              )}
              {running ? "Running rows…" : "Run evaluation"}
            </button>
            <button
              type="button"
              onClick={exportCsv}
              disabled={!rows || rows.length === 0}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-background px-5 py-3 text-sm font-bold text-foreground transition-colors hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Download className="h-4 w-4" aria-hidden="true" /> Export CSV
            </button>
          </div>

          {runError && (
            <p className="mt-4 inline-flex items-center gap-2 rounded-2xl border border-failure/30 bg-failure-soft px-4 py-3 text-sm font-semibold text-failure">
              <TriangleAlert className="h-4 w-4" aria-hidden="true" /> {runError}
            </p>
          )}
        </Panel>

        {summary && (
          <>
            <Panel title="Outcomes">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-success/30 bg-success-soft px-4 py-4 text-success">
                  <span className="block font-mono text-3xl font-medium">{summary.correct}</span>
                  <span className="mt-1 block text-xs font-bold uppercase tracking-wider">Correct</span>
                </div>
                <div className="rounded-2xl border border-failure/30 bg-failure-soft px-4 py-4 text-failure">
                  <span className="block font-mono text-3xl font-medium">{summary.wrongRule}</span>
                  <span className="mt-1 block text-xs font-bold uppercase tracking-wider">Wrong rule</span>
                </div>
                <div className="rounded-2xl border border-border bg-muted px-4 py-4 text-muted-foreground">
                  <span className="block font-mono text-3xl font-medium">{summary.unclear}</span>
                  <span className="mt-1 block text-xs font-bold uppercase tracking-wider">UNCLEAR</span>
                </div>
              </div>
              <p className="mt-4 text-sm leading-6 text-muted-foreground">
                {summary.graded} of {summary.total} rows were graded. UNCLEAR is counted on its own and is
                never treated as correct or wrong.
              </p>
            </Panel>

            <Panel title="Matcher vs baseline · sound vs flawed">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[34rem] border-collapse text-sm">
                  <thead>
                    <tr className="text-left text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      <th className="border-b border-border px-3 py-2">Ground truth</th>
                      <th className="border-b border-border px-3 py-2">Rows</th>
                      <th className="border-b border-border px-3 py-2">Matcher correct</th>
                      <th className="border-b border-border px-3 py-2">Baseline correct</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono">
                    <tr>
                      <td className="border-b border-border px-3 py-3 font-sans font-semibold">Sound rules</td>
                      <td className="border-b border-border px-3 py-3">{summary.sound.total}</td>
                      <td className="border-b border-border px-3 py-3">
                        {summary.sound.matcherCorrect}/{summary.sound.total}
                      </td>
                      <td className="border-b border-border px-3 py-3">
                        {summary.sound.baselineCorrect}/{summary.sound.baselineTotal}
                      </td>
                    </tr>
                    <tr>
                      <td className="border-b border-border px-3 py-3 font-sans font-semibold">Flawed rules</td>
                      <td className="border-b border-border px-3 py-3">{summary.flawed.total}</td>
                      <td className="border-b border-border px-3 py-3">
                        {summary.flawed.matcherCorrect}/{summary.flawed.total}
                      </td>
                      <td className="border-b border-border px-3 py-3">
                        {summary.flawed.baselineCorrect}/{summary.flawed.baselineTotal}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="mt-4 text-sm leading-6 text-muted-foreground">
                Baseline over all graded rows: {summary.baseline.correct} correct,{" "}
                {summary.baseline.incorrect} incorrect
                {summary.baseline.unavailable > 0
                  ? `, ${summary.baseline.unavailable} unavailable`
                  : ""}
                .
              </p>
            </Panel>

            {summary.errors.length > 0 && (
              <Panel title="Errors">
                <ul className="space-y-2">
                  {summary.errors.map((item, index) => (
                    <li
                      key={`${item.line}-${index}`}
                      className="flex gap-3 rounded-2xl border border-failure/30 bg-failure-soft px-4 py-3 text-sm text-failure"
                    >
                      <span className="font-mono font-bold">Row {item.line}</span>
                      <span className="leading-6">{item.message}</span>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}

            <Panel title="Every row">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[44rem] border-collapse text-sm">
                  <thead>
                    <tr className="text-left text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      <th className="border-b border-border px-3 py-2">#</th>
                      <th className="border-b border-border px-3 py-2">Topic</th>
                      <th className="border-b border-border px-3 py-2">Expected</th>
                      <th className="border-b border-border px-3 py-2">Matcher</th>
                      <th className="border-b border-border px-3 py-2">Baseline</th>
                      <th className="border-b border-border px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows?.map((row) => {
                      const matcherText =
                        row.matcher.kind === "matched"
                          ? row.matcher.ruleId
                          : row.matcher.kind === "unclear"
                            ? "UNCLEAR"
                            : row.matcher.kind === "error"
                              ? "error"
                              : "skipped";
                      const baselineText =
                        row.baseline.kind === "ok"
                          ? row.baseline.sound
                            ? "sound"
                            : "flawed"
                          : row.baseline.kind === "error"
                            ? "error"
                            : "skipped";
                      return (
                        <tr key={row.line} className="align-top">
                          <td className="border-b border-border px-3 py-3 font-mono text-muted-foreground">
                            {row.line}
                          </td>
                          <td className="border-b border-border px-3 py-3">{row.topicRaw || "—"}</td>
                          <td className="border-b border-border px-3 py-3 font-mono">
                            {(row.expectedRule ?? row.expectedRuleRaw) || "—"}
                          </td>
                          <td className="border-b border-border px-3 py-3 font-mono">{matcherText}</td>
                          <td className="border-b border-border px-3 py-3 font-mono">{baselineText}</td>
                          <td className="border-b border-border px-3 py-3">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold ${STATUS_STYLES[row.status]}`}
                            >
                              <ShieldQuestion className="h-3.5 w-3.5" aria-hidden="true" />
                              {STATUS_LABELS[row.status]}
                            </span>
                            {row.error && (
                              <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                                {row.error}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Panel>
          </>
        )}
      </main>

      <footer className="border-t border-border bg-background">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-5 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>
            <span className="font-extrabold text-foreground">Lucky?</span> — matcher evaluation.
          </p>
          <p>Ordinary code decides the math. AI only reads the words. Nothing is saved.</p>
        </div>
      </footer>
    </div>
  );
}
