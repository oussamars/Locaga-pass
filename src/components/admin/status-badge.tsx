import type { RequestStatus } from "@/lib/request-status";

const STYLES: Record<RequestStatus, string> = {
  new: "bg-sky-100 text-sky-900 ring-sky-200",
  confirmed: "bg-amber-100 text-amber-900 ring-amber-200",
  completed: "bg-emerald-100 text-emerald-900 ring-emerald-200",
  rejected: "bg-zinc-100 text-zinc-700 ring-zinc-200",
  cancelled: "bg-zinc-100 text-zinc-700 ring-zinc-200",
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
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${STYLES[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}
