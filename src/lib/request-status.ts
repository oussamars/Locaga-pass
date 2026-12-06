/**
 * Service request lifecycle (pure, shared by server and UI).
 *
 *   new ──► confirmed ──► completed
 *    │          │
 *    ├──► rejected
 *    └──► cancelled ◄──┘
 *
 * Terminal: rejected, cancelled, completed. The server enforces this table AND
 * uses a conditional UPDATE (… WHERE status = <expected>) so two admins clicking
 * at the same time can't both succeed.
 */
export const REQUEST_STATUSES = ["new", "confirmed", "rejected", "cancelled", "completed"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

const TRANSITIONS: Record<RequestStatus, readonly RequestStatus[]> = {
  new: ["confirmed", "rejected", "cancelled"],
  confirmed: ["completed", "cancelled"],
  rejected: [],
  cancelled: [],
  completed: [],
};

export function allowedTransitions(from: RequestStatus): readonly RequestStatus[] {
  return TRANSITIONS[from];
}

export function canTransition(from: RequestStatus, to: RequestStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function isTerminal(status: RequestStatus): boolean {
  return TRANSITIONS[status].length === 0;
}

export class InvalidTransitionError extends Error {
  constructor(from: RequestStatus, to: RequestStatus) {
    super(`Invalid request status transition: ${from} → ${to}`);
    this.name = "InvalidTransitionError";
  }
}

export function assertTransition(from: RequestStatus, to: RequestStatus): void {
  if (!canTransition(from, to)) throw new InvalidTransitionError(from, to);
}
