import type { RequestStatus } from "@/lib/request-status";

/** Soft background + same-hue ink (tokens in globals.css, contrast-tested). */
const STYLES: Record<RequestStatus, string> = {
  new: "bg-info-soft text-info",
  confirmed: "bg-warning-soft text-warning",
  completed: "bg-success-soft text-success",
  rejected: "bg-neutral-soft text-neutral",
  cancelled: "bg-neutral-soft text-neutral",
};

export const STATUS_LABEL: Record<RequestStatus, string> = {
  new: "New",
  confirmed: "Confirmed",
  completed: "Completed",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

/** Request status pill. Colour is paired with text, never the only signal. */
export function StatusBadge({ status }: { status: RequestStatus }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${STYLES[status]}`}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {STATUS_LABEL[status]}
    </span>
  );
}
