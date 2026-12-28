/**
 * Shared top-level navigation. Plain anchors (not router Links) so it can render
 * inside components that are mounted without a router in tests.
 */
const NAV_ITEMS = [
  { key: "home", label: "Home", href: "/" },
  { key: "how", label: "How it works", href: "/#how-it-works" },
  { key: "topics", label: "Topics", href: "/#topics" },
  { key: "evaluate", label: "Evaluate", href: "/evaluate" },
] as const;

export type SiteNavKey = (typeof NAV_ITEMS)[number]["key"];

export function SiteNav({ current }: { current?: SiteNavKey }) {
  return (
    <nav aria-label="Main" className="flex flex-wrap items-center gap-gutter-xs">
      {NAV_ITEMS.map((item) => {
        const active = item.key === current;
        return (
          <a
            key={item.key}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex items-center rounded-full px-3 py-1.5 font-label text-label-sm transition-colors duration-state-change ease-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-secondary ${
              active
                ? "bg-light-primary text-light-on-primary"
                : "text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface"
            }`}
          >
            {item.label}
          </a>
        );
      })}
    </nav>
  );
}
