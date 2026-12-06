import { LogOut } from "lucide-react";
import { signOut } from "@/app/login/actions";
import { LocagaLogo } from "@/components/brand/locaga-logo";
import { Button } from "@/components/ui/button";
import type { Actor } from "@/lib/authz";

/** Minimal header for staff areas (M2). The full admin shell arrives in M4/M5. */
export function SignedInHeader({ actor, area }: { actor: Actor; area: string }) {
  return (
    <header className="flex items-center justify-between border-b bg-card px-6 py-3">
      <div className="flex items-center gap-3 text-primary">
        <LocagaLogo />
        <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary-foreground">{area}</span>
      </div>
      <div className="flex items-center gap-3 text-sm">
        <span className="text-muted-foreground">{actor.displayName}</span>
        <form action={signOut}>
          <Button type="submit" variant="outline" size="sm">
            <LogOut aria-hidden /> Sign out
          </Button>
        </form>
      </div>
    </header>
  );
}
