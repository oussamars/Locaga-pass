/**
 * Skeleton for the guest HOME only (streamed first, so phones on slow 4G see the
 * layout immediately). Deliberately scoped with the (home) route group: a loading
 * boundary makes Next.js commit HTTP 200 before the page runs, so pages that can call
 * notFound() (service detail, request status) must not sit under it, or their 404s
 * would become "soft" 200s.
 */
export default function GuestLoading() {
  return (
    <div className="mx-auto min-h-dvh max-w-md bg-bg" aria-busy="true" aria-live="polite">
      <span className="sr-only">Chargement… / Loading…</span>
      <div className="h-[24rem] animate-pulse bg-gradient-to-b from-[#c9d2d8] to-[#8a99a4]" />
      <div className="relative -mt-6 space-y-4 px-4">
        <div className="space-y-3 rounded-[var(--radius-card)] border border-line bg-surface p-5">
          <div className="h-4 w-2/3 animate-pulse rounded bg-surface-2" />
          <div className="h-5 w-1/2 animate-pulse rounded bg-surface-2" />
          <div className="h-11 w-56 animate-pulse rounded-full bg-surface-2" />
        </div>
        <div className="h-80 animate-pulse rounded-[var(--radius-card)] bg-surface-2" />
      </div>
    </div>
  );
}
