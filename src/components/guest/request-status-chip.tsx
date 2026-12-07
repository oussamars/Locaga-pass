import { Check, CircleCheckBig, Clock, X } from "lucide-react";
import type { RequestStatus } from "@/lib/request-status";

/* Status is never colour alone: each chip has an icon and a label. */
const STYLE: Record<RequestStatus, { className: string; Icon: typeof Clock }> = {
  new: { className: "bg-amber-100 text-amber-900", Icon: Clock },
  confirmed: { className: "bg-primary text-on-primary", Icon: Check },
  completed: { className: "bg-emerald-100 text-emerald-900", Icon: CircleCheckBig },
  rejected: { className: "bg-surface-2 text-muted-foreground", Icon: X },
  cancelled: { className: "bg-surface-2 text-muted-foreground", Icon: X },
};

export function RequestStatusChip({ status, label }: { status: RequestStatus; label: string }) {
  const { className, Icon } = STYLE[status];
  return (
    <span data-testid="my-request-status" className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap ${className}`}>
      <Icon className="size-3.5" aria-hidden /> {label}
    </span>
  );
}
