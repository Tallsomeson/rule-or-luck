import { createFileRoute } from "@tanstack/react-router";

import { EvaluatePage } from "@/components/evaluate-page";

export const Route = createFileRoute("/evaluate")({
  head: () => ({
    meta: [
      { title: "Matcher evaluation — Lucky?" },
      { name: "robots", content: "noindex, nofollow" },
      {
        name: "description",
        content: "Internal, unlinked evaluation of the method matcher against a sound/unsound baseline.",
      },
    ],
  }),
  component: EvaluatePage,
});
