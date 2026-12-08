import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { LocagaLogo } from "@/components/brand/locaga-logo";
import { safeNextPath } from "@/lib/authz";
import { getCurrentActor } from "@/server/auth";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in · LOCAGA Pass" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  const nextPath = typeof next === "string" ? next : undefined;

  // Already signed in? Go straight to the right area.
  const actor = await getCurrentActor();
  if (actor) redirect(safeNextPath(nextPath));

  return (
    <main className="grid flex-1 bg-background lg:grid-cols-[1.1fr_1fr]">
      {/* Brand panel (desktop only): Agadir sunset demo photo under the navy overlay. */}
      <div className="relative hidden overflow-hidden bg-rail lg:block">
        <Image src="/demo/activity-camel.jpg" alt="" fill priority sizes="55vw" className="object-cover opacity-70" />
        <div className="absolute inset-0 bg-gradient-to-t from-rail-deep via-rail/70 to-rail/30" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <LocagaLogo variant="full" />
          <span className="h-px w-16 bg-gold-2" aria-hidden />
        </div>
      </div>

      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm space-y-8">
          <div className="flex justify-center text-primary lg:hidden">
            <LocagaLogo variant="full" />
          </div>
          <div className="admin-card space-y-6 p-8">
            <div className="space-y-1.5">
              <h1 className="font-display text-3xl leading-tight">LOCAGA staff sign in</h1>
              <p className="text-sm text-muted-foreground">For LOCAGA team members only.</p>
            </div>
            <LoginForm next={nextPath} />
          </div>
          <p className="text-center text-xs text-muted-foreground">Guests don&apos;t need an account — scan the QR code in your apartment.</p>
        </div>
      </div>
    </main>
  );
}
