import type { Metadata } from "next";
import { SignedInHeader } from "@/components/staff/signed-in-header";
import { requireRole } from "@/server/auth";

export const metadata: Metadata = { title: "Admin · LOCAGA Pass" };

// M2 placeholder: proves authentication + role enforcement. Real dashboard in M4–M6.
export default async function AdminHome() {
  const actor = await requireRole("admin");
  return (
    <div className="flex flex-1 flex-col">
      <SignedInHeader actor={actor} area="Admin" />
      <main className="mx-auto w-full max-w-5xl p-6">
        <h1 className="font-display text-3xl">Welcome, {actor.displayName}</h1>
        <p className="mt-2 text-muted-foreground">Signed in as LOCAGA administrator. The dashboard arrives in the next milestones.</p>
      </main>
    </div>
  );
}
