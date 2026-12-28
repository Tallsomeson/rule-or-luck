import { useState } from "react";
import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  Divide,
  FlaskConical,
  Lightbulb,
  Minus,
  ShieldCheck,
  X,
} from "lucide-react";

import { RuleExplorer } from "@/components/rule-explorer";
import { RULES, TOPICS, TOPIC_LIST, type TopicId } from "@/lib/lucky-content";
import type { RuleId } from "@/lib/lucky-rules";

function TopicIcon({ topic }: { topic: TopicId }) {
  if (topic === "fractions") return <Divide className="h-5 w-5" aria-hidden="true" />;
  if (topic === "negative") return <Minus className="h-5 w-5" aria-hidden="true" />;
  return <ArrowLeftRight className="h-5 w-5" aria-hidden="true" />;
}

export function LuckyApp() {
  const [topicId, setTopicId] = useState<TopicId>("fractions");
  const [ruleId, setRuleId] = useState<RuleId>(TOPICS.fractions.defaultRule);
  const topic = TOPICS[topicId];
  const rules = RULES[topicId];
  const activeRule = rules.find((rule) => rule.id === ruleId);

  function chooseTopic(next: TopicId) {
    setTopicId(next);
    setRuleId(TOPICS[next].defaultRule);
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/80 bg-background">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-5 sm:px-8 lg:px-10">
          <a
            href="#top"
            aria-label="Lucky? home"
            className="inline-flex items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-foreground font-mono text-2xl font-medium text-background">?</span>
            <span className="text-2xl font-extrabold tracking-tight">Lucky?</span>
          </a>
          <div className="flex items-center gap-2 text-right text-xs font-semibold text-muted-foreground sm:text-sm">
            <ShieldCheck className="h-5 w-5 shrink-0 text-success" aria-hidden="true" />
            <span>No sign-up.<br className="sm:hidden" /> No personal data.</span>
          </div>
        </div>
      </header>

      <main id="top">
        <section className="paper-grid overflow-hidden border-b border-border/80">
          <div className="mx-auto grid max-w-7xl gap-12 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[minmax(0,1.1fr)_minmax(360px,0.9fr)] lg:items-center lg:px-10 lg:py-24">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
                <FlaskConical className="h-4 w-4 text-success" aria-hidden="true" />
                A tiny lab for mathematical shortcuts
              </div>
              <h1 className="mt-7 text-5xl font-extrabold leading-[1.03] tracking-[-0.045em] sm:text-6xl lg:text-7xl">
                You got it right. Would your method <span className="text-success">still work?</span>
              </h1>
              <p className="mt-6 max-w-2xl text-lg leading-8 text-muted-foreground">
                A correct answer can be lucky. Test the method on 100 fixed problems and see when it holds, when it breaks, and when it does not apply.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <a
                  href="#lab"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-foreground px-5 py-3.5 text-sm font-bold text-background transition-colors hover:bg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Start testing
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
                <span className="text-sm font-semibold text-muted-foreground">No score. No sign-up. Just evidence.</span>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-md lg:mx-0 lg:justify-self-end">
              <div className="absolute -right-5 -top-8 select-none font-mono text-9xl font-medium text-success/15" aria-hidden="true">?</div>
              <div className="relative rounded-3xl border border-border bg-card p-5 shadow-lg sm:p-7">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">One example is not proof</p>
                  <FlaskConical className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                </div>
                <div className="mt-5 rounded-2xl border border-success/25 bg-success-soft p-5">
                  <p className="font-mono text-3xl font-medium tracking-tight sm:text-4xl">16/64 → 1/4</p>
                  <p className="mt-2 text-sm text-muted-foreground">“Cancel the 6s.”</p>
                  <p className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-success">
                    <Check className="h-4 w-4" aria-hidden="true" /> Works here
                  </p>
                </div>
                <div className="my-4 flex items-center gap-3">
                  <span className="h-px grow bg-border" aria-hidden="true" />
                  <span className="text-xs font-semibold text-muted-foreground">Same shortcut, new problem</span>
                  <span className="h-px grow bg-border" aria-hidden="true" />
                </div>
                <div className="rounded-2xl border border-failure/25 bg-failure-soft p-5">
                  <p className="font-mono text-3xl font-medium tracking-tight sm:text-4xl">12/24 → 1/4</p>
                  <p className="mt-2 text-sm text-muted-foreground">Correct answer: 1/2</p>
                  <p className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-failure">
                    <X className="h-4 w-4" aria-hidden="true" /> Fails here
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16 lg:px-10" aria-labelledby="topics-title">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-success">Choose a topic</p>
            <h2 id="topics-title" className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Three topics. Eight rules. One question.</h2>
            <p className="mt-3 text-base leading-7 text-muted-foreground">Does the rule always work, or did it just work once?</p>
          </div>

          <div className="mt-7 grid gap-3 md:grid-cols-3" role="tablist" aria-label="Math topics">
            {TOPIC_LIST.map((item) => {
              const selected = item.id === topicId;
              return (
                <button
                  key={item.id}
                  id={`topic-${item.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls="rule-lab"
                  onClick={() => chooseTopic(item.id)}
                  className={`rounded-2xl border p-5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                    selected ? "border-foreground bg-foreground text-background" : "border-border bg-card text-foreground hover:border-foreground/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${selected ? "bg-background/10" : "bg-secondary"}`}>
                      <TopicIcon topic={item.id} />
                    </span>
                    <span className={`font-mono text-sm ${selected ? "text-background/60" : "text-muted-foreground"}`}>{item.number}</span>
                  </div>
                  <span className="mt-5 block text-xl font-extrabold">{item.title}</span>
                  <span className={`mt-2 block text-sm leading-6 ${selected ? "text-background/75" : "text-muted-foreground"}`}>{item.description}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section id="lab" className="border-t border-border/80 bg-secondary/35 py-12 sm:py-16" aria-label="Rule testing lab">
          <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
            <div
              id="rule-lab"
              role="tabpanel"
              aria-labelledby={`topic-${topicId}`}
              className="grid gap-6 lg:grid-cols-[290px_minmax(0,1fr)]"
            >
              <aside className="min-w-0">
                <div className="rounded-3xl border border-border bg-card p-5">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">Rules in {topic.title}</p>
                  <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
                    {rules.map((rule) => {
                      const selected = rule.id === activeRule?.id;
                      return (
                        <button
                          key={rule.id}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => setRuleId(rule.id)}
                          className={`rounded-2xl border px-4 py-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                            selected ? "border-foreground bg-foreground text-background" : "border-border bg-background text-foreground hover:border-foreground/40"
                          }`}
                        >
                          <span className="block text-sm font-bold leading-5">{rule.title}</span>
                          <span className={`mt-1.5 block font-mono text-xs ${selected ? "text-background/60" : "text-muted-foreground"}`}>{rule.id}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="mt-4 rounded-3xl border border-border bg-card p-5">
                  <Lightbulb className="h-5 w-5 text-success" aria-hidden="true" />
                  <p className="mt-3 text-sm font-bold">Read the evidence, not your luck.</p>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">Green agrees with the correct answer. Red disagrees. Grey means the rule cannot be used there.</p>
                </div>
              </aside>

              {activeRule && <RuleExplorer key={activeRule.id} rule={activeRule} />}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-background">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
          <p><span className="font-extrabold text-foreground">Lucky?</span> — a small reasoning lab for ages 13+.</p>
          <p>Ordinary code. No AI. No database. Nothing saved.</p>
        </div>
      </footer>
    </div>
  );
}
