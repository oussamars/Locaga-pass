const STYLES = {
  published: "bg-success-soft text-success",
  draft: "bg-warning-soft text-warning",
  archived: "bg-neutral-soft text-neutral",
} as const;

const LABELS = { published: "Published", draft: "Draft", archived: "Archived" } as const;

export function PublishBadge({ status }: { status: keyof typeof STYLES }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${STYLES[status]}`}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {LABELS[status]}
    </span>
  );
}
