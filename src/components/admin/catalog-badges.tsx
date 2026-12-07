const STYLES = {
  published: "bg-emerald-100 text-emerald-900 ring-emerald-200",
  draft: "bg-amber-100 text-amber-900 ring-amber-200",
  archived: "bg-zinc-100 text-zinc-700 ring-zinc-200",
} as const;

const LABELS = { published: "Published", draft: "Draft", archived: "Archived" } as const;

export function PublishBadge({ status }: { status: keyof typeof STYLES }) {
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${STYLES[status]}`}>{LABELS[status]}</span>;
}
