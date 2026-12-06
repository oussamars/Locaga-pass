import {
  BedDouble,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Clock,
  KeyRound,
  Lock,
  MapPin,
  Plane,
  Settings2,
  Snowflake,
  Sparkles,
  Timer,
  Users,
  Wifi,
} from "lucide-react";
import Link from "next/link";
import { LocagaLogo } from "@/components/brand/locaga-logo";
import { CopyButton } from "./copy-button";
import { DemoPhoto } from "./demo-photo";
import { BottomNav, Price, Reassurance, SectionHeader } from "./mock-ui";

/*
 * M1 STATIC MOCK — hardcoded demo content in French, no data access.
 * Approves layout, palette and tone before M3 builds the real, data-driven portal.
 * Prices are DEMO values (except cleaning "dès 200 MAD", published on locaga.com).
 */

const experiences = [
  { file: "activity-quad.jpg", title: "Quad dans les dunes", meta: "2 h · prise en charge", price: "550 MAD", tag: "Désert" },
  { file: "activity-surf.jpg", title: "Cours de surf à Tamraght", meta: "2 h · tous niveaux", price: "450 MAD", tag: "Océan" },
  { file: "activity-boat.jpg", title: "Sortie en mer & dauphins", meta: "4 h · en groupe", price: "550 MAD", tag: "Océan" },
];

const cars = [
  { file: "car-sandero.jpg", title: "Dacia Sandero", seats: 5, gearbox: "Manuelle", price: "300 MAD" },
  { file: "car-suv.jpg", title: "SUV 4x4", seats: 5, gearbox: "Automatique", price: "650 MAD" },
];

const stayServices = [
  { file: "transfer-airport.jpg", icon: Plane, title: "Transfert aéroport", meta: "Agadir Al Massira ↔ appartement", price: "350 MAD", unit: "/ trajet", from: true },
  { file: "service-cleaning.jpg", icon: Sparkles, title: "Ménage pendant le séjour", meta: "Linge frais inclus sur demande", price: "200 MAD", unit: undefined, from: true },
  { file: "property-marina-bedroom.jpg", icon: Timer, title: "Départ tardif", meta: "Selon disponibilité, jusqu'à 14:00", price: "Sur demande", unit: undefined, from: false },
];

export function GuestHomeMock({ theme }: { theme: string }) {
  const serviceHref = `/design/${theme}/service`;
  return (
    <div className="mx-auto min-h-dvh max-w-md bg-bg pb-24 font-sans text-ink">
      {/* ─── Hero ─────────────────────────────────────────── */}
      <header className="relative h-[24rem] text-white">
        <DemoPhoto file="property-marina-living.jpg" alt="Salon lumineux de l'appartement" priority className="absolute inset-0" position="center 70%" />
        <div
          className="absolute inset-0"
          style={{ background: "linear-gradient(180deg, rgb(6 28 43 / 0.55) 0%, transparent 28%, transparent 40%, var(--hero-overlay) 78%)" }}
        />
        <div className="relative flex items-center justify-between px-5 pt-5">
          <LocagaLogo />
          <div className="flex rounded-full bg-black/35 p-1 text-xs font-bold backdrop-blur" role="group" aria-label="Langue">
            <span className="rounded-full bg-white px-3 py-1.5 text-[#0d2231]">FR</span>
            <span className="px-3 py-1.5">EN</span>
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0 px-5 pb-10">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
            <CalendarDays className="size-3.5" aria-hidden /> Votre séjour · 12 → 16 déc.
          </p>
          <h1 className="font-display mt-3 text-[2.75rem] leading-[1]">Bienvenue à Agadir</h1>
          <p className="mt-2 flex items-center gap-1.5 text-white/90">
            <MapPin className="size-4" aria-hidden /> Appartement Océan · Marina
          </p>
        </div>
      </header>

      <main className="space-y-10 px-4">
        {/* ─── Essentials ───────────────────────────────── */}
        <section
          aria-labelledby="essentials"
          className="relative -mt-6 rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-[0_18px_40px_-20px_rgb(13_34_49/0.45)]"
        >
          <h2 id="essentials" className="sr-only">L&apos;essentiel</h2>
          <div className="flex items-center gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-surface-2 text-primary">
              <Wifi className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Wi-Fi · LOCAGA-Ocean-5G</p>
              <p className="mt-0.5 truncate font-mono text-[1.05rem] font-medium">soleil-agadir-2026</p>
            </div>
          </div>
          <div className="mt-4">
            <CopyButton value="soleil-agadir-2026" label="Copier le mot de passe" copiedLabel="Mot de passe copié" />
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4 text-sm">
            <div className="flex items-center gap-2.5">
              <Clock className="size-4 text-accent-ink" aria-hidden />
              <div><dt className="text-muted-foreground">Arrivée</dt><dd className="font-semibold">dès 15:00</dd></div>
            </div>
            <div className="flex items-center gap-2.5">
              <KeyRound className="size-4 text-accent-ink" aria-hidden />
              <div><dt className="text-muted-foreground">Départ</dt><dd className="font-semibold">avant 11:00</dd></div>
            </div>
          </dl>
          <a href="#" className="mt-4 flex min-h-12 items-center justify-between rounded-2xl bg-surface-2 px-4 text-sm font-semibold">
            <span className="flex items-center gap-2.5"><BookOpen className="size-4 text-primary" aria-hidden /> Guide : règles, parking, équipements</span>
            <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
          </a>
        </section>

        {/* ─── Featured experience ──────────────────────── */}
        <section aria-labelledby="experiences">
          <SectionHeader
            id="experiences"
            eyebrow="Avec AgadirVisit"
            title="Vivez Agadir autrement"
            action={<a href="#" className="pb-1 text-sm font-bold whitespace-nowrap text-primary underline-offset-4 hover:underline">Tout voir</a>}
          />
          <Link href={serviceHref} className="relative block overflow-hidden rounded-[var(--radius-card)] text-white">
            <DemoPhoto file="activity-camel.jpg" alt="Caravane de dromadaires au coucher du soleil sur la plage" className="h-80" position="center 60%" sizes="(max-width: 448px) 100vw, 448px" />
            <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, transparent 35%, var(--hero-overlay) 75%)" }} />
            <span className="absolute top-4 left-4 rounded-full bg-sunset px-3 py-1 text-xs font-bold text-on-sunset">Coup de cœur</span>
            <div className="absolute inset-x-0 bottom-0 p-5">
              <h3 className="font-display text-[1.9rem] leading-tight">Dromadaires au coucher du soleil</h3>
              <p className="mt-1 text-sm text-white/90">2 h sur la plage · thé à la menthe · prise en charge</p>
              <div className="mt-4 flex items-center justify-between gap-3">
                <Price amount="380 MAD" unit="/ pers." />
                <span className="inline-flex min-h-11 items-center rounded-full bg-white px-4 text-sm font-bold text-[#0d2231]">
                  Demander cette sortie
                </span>
              </div>
            </div>
          </Link>

          {/* Other experiences — horizontal rail */}
          <ul className="rail -mx-4 mt-4 flex gap-3 overflow-x-auto px-4 pb-1" aria-label="Autres expériences">
            {experiences.map((e) => (
              <li key={e.title} className="w-60 shrink-0">
                <Link href={serviceHref} className="relative block overflow-hidden rounded-[var(--radius-card)] text-white">
                  <DemoPhoto file={e.file} alt={e.title} className="h-72" sizes="240px" />
                  <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, transparent 40%, var(--hero-overlay) 80%)" }} />
                  <span className="absolute top-3 left-3 rounded-full bg-black/40 px-2.5 py-1 text-[0.7rem] font-bold backdrop-blur">{e.tag}</span>
                  <div className="absolute inset-x-0 bottom-0 p-4">
                    <h3 className="text-lg leading-snug font-bold">{e.title}</h3>
                    <p className="mt-0.5 text-xs text-white/85">{e.meta}</p>
                    <p className="mt-2 text-sm"><Price amount={e.price} unit="/ pers." /></p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* ─── How it works ─────────────────────────────── */}
        <section aria-labelledby="how" className="rounded-[var(--radius-card)] bg-surface-2 p-5">
          <h2 id="how" className="font-display text-2xl">Comment ça marche</h2>
          <ol className="mt-4 space-y-4">
            {[
              ["Choisissez", "une voiture, une sortie ou un service."],
              ["Envoyez votre demande", "en 30 secondes, sans compte."],
              ["Recevez la confirmation", "de notre équipe sur WhatsApp."],
            ].map(([title, text], i) => (
              <li key={title} className="flex gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-on-primary">{i + 1}</span>
                <p className="pt-1 text-sm"><span className="font-bold">{title}</span> {text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-4"><Reassurance>Sans engagement · aucun paiement en ligne</Reassurance></div>
        </section>

        {/* ─── Cars ─────────────────────────────────────── */}
        <section aria-labelledby="cars">
          <SectionHeader id="cars" eyebrow="LOCAGA Cars" title="Explorez à votre rythme" />
          <ul className="grid grid-cols-2 gap-3">
            {cars.map((c) => (
              <li key={c.title} className="flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
                <DemoPhoto file={c.file} alt={c.title} className="h-32" sizes="(max-width: 448px) 50vw, 224px" />
                <div className="flex flex-1 flex-col p-3.5">
                  <h3 className="font-bold">{c.title}</h3>
                  <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><Users className="size-3.5" aria-hidden />{c.seats}</span>
                    <span className="flex items-center gap-1"><Settings2 className="size-3.5" aria-hidden />{c.gearbox}</span>
                    <span className="flex items-center gap-1"><Snowflake className="size-3.5" aria-hidden />Clim</span>
                  </p>
                  <p className="mt-3 text-sm"><Price amount={c.price} unit="/ jour" /></p>
                  <Link href={serviceHref} className="mt-3 inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-3 text-sm font-bold text-on-primary hover:bg-primary-hover">
                    Demander
                  </Link>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-3 px-1"><Reassurance>Livraison possible à l&apos;appartement · disponibilité confirmée sur WhatsApp</Reassurance></div>
        </section>

        {/* ─── In-stay services ─────────────────────────── */}
        <section aria-labelledby="services">
          <SectionHeader id="services" eyebrow="Pendant votre séjour" title="On s'occupe de tout" />
          <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
            {stayServices.map((s) => (
              <li key={s.title}>
                <Link href={serviceHref} className="flex min-h-20 items-center gap-3 p-3 hover:bg-surface-2">
                  <DemoPhoto file={s.file} alt="" className="size-16 shrink-0 rounded-2xl" sizes="64px" />
                  <div className="min-w-0 flex-1">
                    <h3 className="flex items-center gap-1.5 font-bold"><s.icon className="size-4 text-accent-ink" aria-hidden />{s.title}</h3>
                    <p className="truncate text-xs text-muted-foreground">{s.meta}</p>
                    <p className="mt-1 text-sm"><Price amount={s.price} unit={s.unit} from={s.from} /></p>
                  </div>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* ─── Your apartment ───────────────────────────── */}
        <section aria-labelledby="apartment">
          <SectionHeader id="apartment" eyebrow="Votre appartement" title="Comme à la maison" />
          <div className="grid h-56 grid-cols-3 grid-rows-2 gap-2 overflow-hidden rounded-[var(--radius-card)]">
            <DemoPhoto file="locaga_1.avif" alt="Salon avec canapé d'angle" className="col-span-2 row-span-2" sizes="(max-width: 448px) 66vw, 300px" />
            <DemoPhoto file="property-marina-bedroom.jpg" alt="Chambre avec balcon" sizes="150px" />
            <DemoPhoto file="property-founty-kitchen.jpg" alt="Cuisine équipée" sizes="150px" position="center 40%" />
          </div>
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 px-1 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5"><BedDouble className="size-4" aria-hidden /> 2 chambres</span>
            <span className="flex items-center gap-1.5"><Users className="size-4" aria-hidden /> 4 voyageurs</span>
            <span className="flex items-center gap-1.5"><Wifi className="size-4" aria-hidden /> Fibre</span>
          </p>
        </section>

        {/* ─── Partner offer ────────────────────────────── */}
        <section aria-labelledby="offers" className="relative overflow-hidden rounded-[var(--radius-card)] text-white">
          <DemoPhoto file="partner-restaurant.jpg" alt="" className="absolute inset-0" sizes="448px" />
          <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgb(6 28 43 / 0.45) 0%, rgb(6 28 43 / 0.85) 55%)" }} />
          <div className="relative p-5">
            <p className="text-[0.7rem] font-bold tracking-[0.18em] uppercase opacity-85">Offre réservée aux invités</p>
            <h2 id="offers" className="font-display mt-1 text-[2rem] leading-tight">-10 % au restaurant partenaire</h2>
            <p className="mt-2 text-sm text-white/90">Cuisine marocaine à 5 min. Entrez votre code de séjour pour recevoir votre coupon personnel.</p>
            <a href="#" className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-full bg-feature-cta px-5 text-sm font-bold text-on-feature-cta">
              <Lock className="size-4" aria-hidden /> Obtenir mon coupon
            </a>
          </div>
        </section>

        <footer className="space-y-1 pb-6 text-center text-xs text-muted-foreground">
          <p className="font-semibold">LOCAGA · Conciergerie & Immobilier · Agadir</p>
          <p>Démonstration — données et prix fictifs</p>
        </footer>
      </main>

      <BottomNav active="home" theme={theme} />
    </div>
  );
}
