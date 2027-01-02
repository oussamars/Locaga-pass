import { Car, ChevronRight, Clock, KeyRound, ListChecks, LogOut, MessageCircle, Phone, ScrollText, Wifi, Wrench } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { BottomNav } from "@/components/guest/bottom-nav";
import { CopyButton } from "@/components/guest/copy-button";
import { PageHeader } from "@/components/guest/page-header";
import { Photo } from "@/components/guest/photo";
import { TrackEvent } from "@/components/guest/track-event";
import { getDb } from "@/db/client";
import { localized, localizedList, type Locale } from "@/i18n/locale";
import { LOCAL_GUIDE_COVER } from "@/lib/local-places";
import { listPublishedLocalPlaces } from "@/server/local-places";
import { loadProperty, safeWhatsappLink } from "../data";

function Section({ id, icon, title, children }: { id: string; icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
      <h2 id={id} className="flex items-center gap-2.5 text-lg font-bold">
        <span className="grid size-9 place-items-center rounded-xl bg-surface-2 text-primary">{icon}</span>
        {title}
      </h2>
      <div className="mt-3 text-[0.95rem] leading-relaxed">{children}</div>
    </section>
  );
}

function BulletList({ items, ordered = false }: { items: string[]; ordered?: boolean }) {
  const Tag = ordered ? "ol" : "ul";
  return (
    <Tag className="space-y-2">
      {items.map((item, i) => (
        <li key={item} className="flex gap-2.5">
          <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-surface-2 text-[0.7rem] font-bold text-primary">
            {ordered ? i + 1 : "•"}
          </span>
          <span>{item}</span>
        </li>
      ))}
    </Tag>
  );
}

export default async function GuidePage({ params }: PageProps<"/p/[slug]/guide">) {
  const { slug } = await params;
  const property = await loadProperty(slug);
  if (!property) notFound();

  const [locale, t, th, tc, tn, tl, places] = await Promise.all([
    getLocale() as Promise<Locale>,
    getTranslations("guide"),
    getTranslations("home"),
    getTranslations("common"),
    getTranslations("help"),
    getTranslations("localGuide"),
    listPublishedLocalPlaces(getDb(), property.organizationId),
  ]);
  const g = property.guide;
  const rules = localizedList(g.houseRules, locale);
  const checkout = localizedList(g.checkoutSteps, locale);
  const appliances = localizedList(g.appliances, locale);
  const parking = localized(g.parking, locale);
  const helpHref = safeWhatsappLink(property.supportWhatsapp, tn("whatsappMessage", { property: property.name }));

  return (
    <div className="mx-auto min-h-dvh max-w-md bg-bg pb-24 text-ink">
      <TrackEvent type="page_view" slug={slug} />
      <PageHeader backHref={`/p/${slug}`} backLabel={tc("back")} title={t("title")} subtitle={property.name} />

      <main className="space-y-4 px-4 pt-4">
        {places.length > 0 && (
          <Link
            href={`/p/${slug}/local`}
            data-testid="guide-local-places"
            className="block overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface-2 hover:border-primary/30"
          >
            <Photo src={LOCAL_GUIDE_COVER} alt="" className="aspect-[16/9]" priority />
            <span className="flex items-center gap-3 p-5">
              <span className="min-w-0 flex-1">
                <span className="block font-display text-2xl leading-tight text-primary">{tl("homeTitle")}</span>
                <span className="mt-1 block leading-snug">{tl("homeText")}</span>
              </span>
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                <ChevronRight className="size-5" aria-hidden />
              </span>
            </span>
          </Link>
        )}

        {property.wifiSsid && property.wifiPassword && (
          <Section id="wifi" icon={<Wifi className="size-4" aria-hidden />} title={th("wifi")}>
            <p className="text-muted-foreground">{property.wifiSsid}</p>
            <p className="font-mono text-lg font-medium">{property.wifiPassword}</p>
            <div className="mt-3">
              <CopyButton value={property.wifiPassword} label={th("copyPassword")} copiedLabel={th("copied")} />
            </div>
          </Section>
        )}

        <Section id="times" icon={<Clock className="size-4" aria-hidden />} title={t("times")}>
          <dl className="grid grid-cols-2 gap-3">
            <div>
              <dt className="flex items-center gap-1.5 text-muted-foreground"><KeyRound className="size-4" aria-hidden /> {th("checkIn")}</dt>
              <dd className="font-semibold">{th("checkInValue", { time: property.checkinTime })}</dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-muted-foreground"><LogOut className="size-4" aria-hidden /> {th("checkOut")}</dt>
              <dd className="font-semibold">{th("checkOutValue", { time: property.checkoutTime })}</dd>
            </div>
          </dl>
        </Section>

        {rules.length > 0 && (
          <Section id="rules" icon={<ScrollText className="size-4" aria-hidden />} title={t("houseRules")}>
            <BulletList items={rules} />
          </Section>
        )}

        {checkout.length > 0 && (
          <Section id="checkout" icon={<ListChecks className="size-4" aria-hidden />} title={t("checkout")}>
            <BulletList items={checkout} ordered />
          </Section>
        )}

        {parking && (
          <Section id="parking" icon={<Car className="size-4" aria-hidden />} title={t("parking")}>
            <p>{parking}</p>
          </Section>
        )}

        {appliances.length > 0 && (
          <Section id="appliances" icon={<Wrench className="size-4" aria-hidden />} title={t("appliances")}>
            <BulletList items={appliances} />
          </Section>
        )}

        {g.contacts.length > 0 && (
          <Section id="contacts" icon={<Phone className="size-4" aria-hidden />} title={t("contacts")}>
            <ul className="divide-y divide-line">
              {g.contacts.map((c) => (
                <li key={`${c.phone}-${c.label.fr}`}>
                  <a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`} className="flex min-h-12 items-center justify-between gap-3 py-2">
                    <span>{localized(c.label, locale)}</span>
                    <span className="font-semibold whitespace-nowrap text-primary">{c.phone}</span>
                  </a>
                </li>
              ))}
            </ul>
          </Section>
        )}

        <a href={helpHref} target="_blank" rel="noopener noreferrer" className="flex min-h-14 items-center justify-center gap-2 rounded-full bg-whatsapp px-5 font-bold text-white">
          <MessageCircle className="size-5" aria-hidden /> {t("needHelp")}
        </a>

        <p className="pt-2 pb-6 text-center text-xs text-muted-foreground">{tc("demoFooter")}</p>
      </main>

      <BottomNav slug={slug} active="guide" whatsappHref={helpHref} />
    </div>
  );
}
