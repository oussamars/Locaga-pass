import { ArrowLeft, Check, Clock, MapPin, Sunset, Users } from "lucide-react";
import Link from "next/link";
import { DemoPhoto } from "./demo-photo";
import { Price } from "./mock-ui";
import { RequestFormMock } from "./request-form-mock";

/* M1 STATIC MOCK — service detail + request form (French, demo content). */
export function ServiceDetailMock({ theme }: { theme: string }) {
  return (
    <div className="mx-auto min-h-dvh max-w-md bg-bg pb-28 font-sans text-ink">
      <header className="relative h-80 text-white">
        <DemoPhoto file="activity-quad.jpg" alt="Quads dans les dunes près d'Agadir" priority className="absolute inset-0" />
        <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgb(6 28 43 / 0.5) 0%, transparent 30%, transparent 45%, var(--hero-overlay) 85%)" }} />
        <Link
          href={`/design/${theme}`}
          aria-label="Retour"
          className="absolute top-4 left-4 grid size-11 place-items-center rounded-full bg-black/35 backdrop-blur"
        >
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        <div className="absolute inset-x-0 bottom-0 px-5 pb-6">
          <p className="text-[0.7rem] font-bold tracking-[0.18em] uppercase opacity-90">Activité · AgadirVisit</p>
          <h1 className="font-display mt-1 text-[2.4rem] leading-[1.05]">Quad dans les dunes</h1>
        </div>
      </header>

      <main className="space-y-7 px-4 pt-5">
        <ul className="flex flex-wrap gap-2 text-sm">
          {[
            { icon: Clock, text: "2 heures" },
            { icon: MapPin, text: "Prise en charge à l'appartement" },
            { icon: Users, text: "Dès 1 personne" },
            { icon: Sunset, text: "Matin ou fin d'après-midi" },
          ].map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5">
              <Icon className="size-4 text-accent-ink" aria-hidden /> {text}
            </li>
          ))}
        </ul>

        <section aria-labelledby="about">
          <div className="flex items-baseline justify-between">
            <h2 id="about" className="font-display text-2xl">L&apos;expérience</h2>
            <p className="text-lg"><Price amount="550 MAD" unit="/ pers." /></p>
          </div>
          <p className="mt-2 leading-relaxed text-muted-foreground">
            Pilotez votre quad à travers les dunes dorées aux portes d&apos;Agadir, avec un guide local.
            Une pause thé vous attend face au paysage avant le retour.
          </p>
          <ul className="mt-4 space-y-2 text-sm">
            {["Transport aller-retour depuis l'appartement", "Casque et équipement fournis", "Guide local + thé à la menthe"].map((t) => (
              <li key={t} className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden /> {t}</li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="request" className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <h2 id="request" className="font-display mb-4 text-2xl">Demander cette sortie</h2>
          <RequestFormMock />
        </section>

        <p className="pb-6 text-center text-xs text-muted-foreground">Démonstration — données et prix fictifs</p>
      </main>
    </div>
  );
}
