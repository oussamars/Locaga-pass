import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LocagaLogo } from "@/components/brand/locaga-logo";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { safeNextPath } from "@/lib/authz";
import { getCurrentActor } from "@/server/auth";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in · LOCAGA Pass" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  const nextPath = typeof next === "string" ? next : undefined;

  // Already signed in? Go straight to the right area.
  const actor = await getCurrentActor();
  if (actor) redirect(safeNextPath(nextPath, actor.role));

  return (
    <main className="flex flex-1 items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex justify-center text-primary">
          <LocagaLogo variant="full" />
        </div>
        <Card>
          <CardHeader>
            {/* Real <h1>: shadcn CardTitle renders a <div>, which leaves the page without a heading. */}
            <h1 className="font-display text-2xl leading-tight">Staff & partner sign in</h1>
            <CardDescription>LOCAGA team members and partner businesses only.</CardDescription>
          </CardHeader>
          <CardContent>
            <LoginForm next={nextPath} />
          </CardContent>
        </Card>
        <p className="text-center text-xs text-muted-foreground">Guests don&apos;t need an account — scan the QR code in your apartment.</p>
      </div>
    </main>
  );
}
