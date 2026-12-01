export const REPO = "https://github.com/ometere123/exeetqi";
/** `desktop: false` items are omitted from the desktop bar (the wordmark already links home) but listed in the mobile menu. */
export const NAV = [
  { n: "01", href: "/", label: "Overview", desktop: false },
  { n: "02", href: "/guide/", label: "Guide", desktop: true },
  { n: "03", href: "/lifecycle/", label: "Lifecycle", desktop: true },
  { n: "04", href: "/evidence/", label: "Evidence", desktop: true },
  { n: "05", href: "/reproduce/", label: "Reproduce", desktop: true },
  { n: "06", href: "/downloads/", label: "Downloads", desktop: true },
  { n: "07", href: "/limits/", label: "Limits", desktop: true },
  { n: "08", href: "/workspace/", label: "Workspace", desktop: true },
] as const;
