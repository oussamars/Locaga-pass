import type { Metadata } from "next";
import { LogOut } from "lucide-react";
import { signOut } from "@/app/login/actions";
import { AdminNav } from "@/components/admin/admin-nav";
import { LiveRefresh } from "@/components/admin/live-refresh";
import { LocagaLogo } from "@/components/brand/locaga-logo";
import { Button } from "@/components/ui/button";
import { getDb } from "@/db/client";
import { requireRole } from "@/server/auth";
import { countRequestsByStatus, recentNewRequestTimes } from "@/server/requests";

export const metadata: Metadata = { title: { default: "Admin · LOCAGA Pass", template: "%s · LOCAGA Admin" }, robots: { index: false, follow: false } };

/** Admin shell. requireRole here protects every /admin page; actions re-check on their own. */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const actor = await requireRole("admin");
  const db = getDb();
  const [counts, arrivals] = await Promise.all([countRequestsByStatus(db, actor.organizationId), recentNewRequestTimes(db, actor.organizationId)]);

  return (
    <div lang="en" className="flex min-h-dvh flex-1 flex-col bg-background lg:flex-row">
      <aside className="border-b bg-card p-4 lg:sticky lg:top-0 lg:h-dvh lg:w-60 lg:shrink-0 lg:border-r lg:border-b-0">
        <div className="mb-4 flex items-center justify-between text-primary lg:mb-8">
          <LocagaLogo />
          <span className="rounded-full bg-secondary px-2 py-0.5 text-[0.65rem] font-bold tracking-wide text-secondary-foreground uppercase">Admin</span>
        </div>
        <AdminNav newCount={counts.new} />
        <LiveRefresh newCount={counts.new} arrivals={arrivals} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-end gap-3 border-b bg-card px-6 py-3 text-sm">
          <span className="text-muted-foreground">{actor.displayName}</span>
          <form action={signOut}>
            <Button type="submit" variant="outline" size="sm">
              <LogOut aria-hidden /> Sign out
            </Button>
          </form>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
