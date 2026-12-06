import type { Metadata } from "next";
import { SignedInHeader } from "@/components/staff/signed-in-header";
import { requireRole } from "@/server/auth";

export const metadata: Metadata = { title: "Partner · LOCAGA Connect" };

// M2 placeholder: proves partner authentication. Coupon redemption UI arrives in M7.
export default async function PartnerHome() {
  const actor = await requireRole("partner");
  return (
    <div className="flex flex-1 flex-col">
      <SignedInHeader actor={actor} area="Partner" />
      <main className="mx-auto w-full max-w-md p-6">
        <h1 className="font-display text-3xl">Bonjour, {actor.displayName}</h1>
        <p className="mt-2 text-muted-foreground">Partner portal — coupon validation arrives in milestone M7.</p>
      </main>
    </div>
  );
}
