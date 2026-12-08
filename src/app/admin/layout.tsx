import type { Metadata } from "next";
import { LogOut } from "lucide-react";
import { signOut } from "@/app/login/actions";
import { AdminNav } from "@/components/admin/admin-nav";
import { LiveRefresh } from "@/components/admin/live-refresh";
import { LocagaLogo } from "@/components/brand/locaga-logo";
import { getDb } from "@/db/client";
import { requireRole } from "@/server/auth";
import { countRequestsByStatus, recentNewRequestTimes } from "@/server/requests";

export const metadata: Metadata = { title: { default: "Admin · LOCAGA Pass", template: "%s · LOCAGA Admin" }, robots: { index: false, follow: false } };

function SignOutButton({ className = "" }: { className?: string }) {
  return (
    <form action={signOut} className={className}>
      <button
        type="submit"
        className="inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium text-rail-ink transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-3 focus-visible:ring-gold-2/60 focus-visible:outline-none"
      >
        <LogOut className="size-4" aria-hidden /> Sign out
      </button>
    </form>
  );
}

/** Admin shell. requireRole here protects every /admin page; actions re-check on their own. */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const actor = await requireRole("admin");
  const db = getDb();
  const [counts, arrivals] = await Promise.all([countRequestsByStatus(db, actor.organizationId), recentNewRequestTimes(db, actor.organizationId)]);
  const initials = actor.displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

  return (
    <div lang="en" className="flex min-h-dvh flex-1 flex-col bg-background lg:flex-row">
      {/* Navy sidebar on desktop; a navy top bar with a scrollable nav on small screens. */}
      <aside className="bg-gradient-to-b from-rail to-rail-deep text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col">
        <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-4 lg:pt-7 lg:pb-8">
          <LocagaLogo />
          <span className="rounded-full border border-gold-2/50 px-2 py-0.5 text-[0.62rem] font-bold tracking-[0.14em] text-gold-2 uppercase">Admin</span>
          <SignOutButton className="ml-auto lg:hidden" />
        </div>
        <div className="px-3 pb-3 lg:flex-1 lg:pb-0">
          <AdminNav newCount={counts.new} />
        </div>
        <div className="hidden items-center gap-3 border-t border-white/10 px-5 py-4 lg:flex">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gold-2 text-xs font-bold text-deep" aria-hidden>
            {initials}
          </span>
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-white">{actor.displayName}</span>
        </div>
        <div className="hidden px-3 pb-5 lg:block">
          <SignOutButton />
        </div>
      </aside>
      <div className="relative min-w-0 flex-1 overflow-hidden">
        {/* Decorative: warm sand band + a soft gold "sun" (the logo's sun disc), behind the page. */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-surface-2 via-surface-2/60 to-transparent" />
        <div aria-hidden className="pointer-events-none absolute -top-40 -right-32 size-[30rem] rounded-full bg-[radial-gradient(circle,rgb(201_163_107/0.28),rgb(201_163_107/0)_65%)]" />
        <main className="relative mx-auto w-full max-w-6xl px-5 py-8 lg:px-10 lg:py-10">{children}</main>
      </div>
      {/* Outside the sticky sidebar: sticky creates its own stacking context, which trapped
          the banner's z-index under the page content (the overview table covered it). */}
      <LiveRefresh newCount={counts.new} arrivals={arrivals} />
    </div>
  );
}
