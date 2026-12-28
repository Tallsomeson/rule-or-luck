import { createFileRoute } from "@tanstack/react-router";

import { LuckyApp } from "@/components/lucky-app";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Lucky? — Would your method still work?" },
      {
        name: "description",
        content: "Test fraction, negative-number, and decimal shortcuts on 100 fixed problems. No AI, no sign-up, and no personal data.",
      },
      { property: "og:title", content: "Lucky? — Would your method still work?" },
      {
        property: "og:description",
        content: "A tiny reasoning lab for testing mathematical shortcuts on 100 fixed problems.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return <LuckyApp />;
}
