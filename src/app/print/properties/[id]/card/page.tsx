import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LocagaLogo } from "@/components/brand/locaga-logo";
import { getDb } from "@/db/client";
import { guestPageUrl, qrSvg, wifiPayload } from "@/lib/qr";
import { requireRole } from "@/server/auth";
import { getPropertyForAdmin } from "@/server/catalog";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Welcome card", robots: { index: false, follow: false } };

/**
 * Printable in-apartment welcome card (A6 portrait, bilingual FR/EN).
 * Two QR codes: the guest page (needs internet) and the Wi-Fi network (works offline,
 * so a guest without mobile data can get online first).
 */
export default async function WelcomeCard({ params }: PageProps<"/print/properties/[id]/card">) {
  const actor = await requireRole("admin");
  const { id } = await params;
  const property = await getPropertyForAdmin(getDb(), actor.organizationId, id);
  if (!property) notFound();

  const url = guestPageUrl(process.env.NEXT_PUBLIC_APP_URL ?? "", property.publicSlug);
  const hasWifi = Boolean(property.wifiSsid && property.wifiPassword);
  const [pageQr, wifiQr] = await Promise.all([qrSvg(url), hasWifi ? qrSvg(wifiPayload(property.wifiSsid!, property.wifiPassword!)) : null]);
  const displayUrl = url.replace(/^https?:\/\//, "");

  return (
    <div className="flex flex-1 flex-col items-center gap-6 bg-zinc-200 p-6 print:block print:bg-white print:p-0">
      {/* A6 = 105 × 148 mm */}
      <style>{`@page { size: 105mm 148mm; margin: 0 } @media print { html, body { background: white } }`}</style>
      <div className="flex gap-3 print:hidden">
        <PrintButton />
        <p className="self-center text-sm text-zinc-600">A6 card (105 × 148 mm). Print at 100 % scale, no margins.</p>
      </div>

      <article className="flex h-[148mm] w-[105mm] flex-col overflow-hidden bg-[#faf8f4] text-[#0d2231] shadow-xl print:shadow-none" data-testid="welcome-card">
        <header className="bg-[#083652] px-[7mm] pt-[6mm] pb-[5mm] text-white">
          <LocagaLogo variant="full" />
          <h1 className="font-display mt-[4mm] text-[19pt] leading-[1.05]">
            Bienvenue <span className="text-[#dfcdae]">·</span> Welcome
          </h1>
          <p className="mt-[1mm] text-[8.5pt] text-white/85">{property.name}</p>
        </header>

        <section className="flex flex-1 items-center gap-[5mm] px-[7mm] py-[5mm]">
          <div className="w-[38mm] shrink-0 [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: pageQr }} />
          <div className="text-[8.5pt] leading-snug">
            <p className="font-bold text-[10pt]">Votre guide & nos services</p>
            <p className="text-[#5b6872]">Your guide & our services</p>
            <ul className="mt-[2mm] space-y-[0.6mm]">
              <li>Wi-Fi, règles, départ · House info</li>
              <li>Voitures, excursions · Cars, trips</li>
              <li>Aide WhatsApp · WhatsApp help</li>
            </ul>
            <p className="mt-[2mm] font-mono text-[6.5pt] break-all text-[#5b6872]">{displayUrl}</p>
          </div>
        </section>

        {hasWifi && wifiQr && (
          <section className="mx-[7mm] mb-[5mm] flex items-center gap-[4mm] rounded-[4mm] border border-[#083652]/15 bg-white p-[3.5mm]">
            <div className="w-[22mm] shrink-0 [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: wifiQr }} />
            <div className="min-w-0 text-[8pt] leading-snug">
              <p className="font-bold">Wi-Fi · scannez pour vous connecter</p>
              <p className="text-[#5b6872]">Scan to join the network</p>
              {/* Values sit on their own line and wrap: a guest has to be able to type them in full. */}
              <p className="mt-[1.5mm] text-[#5b6872]">Réseau / Network</p>
              <p className="font-bold break-all" data-testid="card-wifi-ssid">{property.wifiSsid}</p>
              <p className="mt-[0.8mm] text-[#5b6872]">Mot de passe / Password</p>
              <p className="font-mono font-bold break-all" data-testid="card-wifi-password">{property.wifiPassword}</p>
            </div>
          </section>
        )}

        <footer className="px-[7mm] pb-[4mm] text-center text-[6.5pt] text-[#5b6872]">LOCAGA · Conciergerie & Immobilier · Agadir</footer>
      </article>
    </div>
  );
}
