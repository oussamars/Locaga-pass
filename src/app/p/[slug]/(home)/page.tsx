import {
  BedDouble,
  BookOpen,
  ChevronRight,
  ClipboardList,
  Clock,
  KeyRound,
  MapPin,
  Plane,
  Settings2,
  Snowflake,
  SprayCan,
  Tag,
  Timer,
  Users,
  Wifi,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { LocagaLogo } from "@/components/brand/locaga-logo";
import { BottomNav } from "@/components/guest/bottom-nav";
import { CopyButton } from "@/components/guest/copy-button";
import { HeaderSwitches } from "@/components/guest/header-switches";
import { Photo } from "@/components/guest/photo";
import { RequestStatusChip } from "@/components/guest/request-status-chip";
import { TrackEvent } from "@/components/guest/track-event";
import {
  ServiceDiscountBadge,
  ServicePrice,
} from "@/components/guest/service-price";
import { Reassurance, SectionHeader } from "@/components/guest/ui";
import { getDb } from "@/db/client";
import { localized, type Locale } from "@/i18n/locale";
import {
  BEAUTY_COVER,
  HEALTHCARE,
  HEALTHCARE_COVER,
  isHealthcare,
} from "@/lib/categories";
import { listPublishedLocalPlaces } from "@/server/local-places";
import { readMyRequests } from "@/server/my-requests";
import { listPublicRequests } from "@/server/requests";
import type { GuestService } from "@/server/guest";
import {
  loadProperty,
  loadServices,
  percentNumber,
  safeWhatsappLink,
} from "../data";

const HERO_GRADIENT =
  "linear-gradient(180deg, rgb(6 28 43 / 0.55) 0%, transparent 28%, transparent 40%, var(--hero-overlay) 78%)";
const CARD_GRADIENT =
  "linear-gradient(180deg, transparent 40%, var(--hero-overlay) 80%)";

export default async function GuestHome({ params }: PageProps<"/p/[slug]">) {
  const { slug } = await params;
  const property = await loadProperty(slug);
  if (!property) notFound();

  const [services, locale, t, tc] = await Promise.all([
    loadServices(property.organizationId),
    getLocale() as Promise<Locale>,
    getTranslations("home"),
    getTranslations("common"),
  ]);
  const [th, ts, tm, trs, myRefs] = await Promise.all([
    getTranslations("help"),
    getTranslations("service"),
    getTranslations("myRequests"),
    getTranslations("requestStatus"),
    readMyRequests(),
  ]);
  const [tl, localPlaces] = await Promise.all([
    getTranslations("localGuide"),
    listPublishedLocalPlaces(getDb(), property.organizationId),
  ]);
  // Only queried when this phone has sent requests (most first visits skip it).
  const myRequests =
    myRefs.length > 0
      ? await listPublicRequests(getDb(), property.id, myRefs)
      : [];
  const latest = myRequests[0];
  const openCount = myRequests.filter(
    (r) => r.status === "new" || r.status === "confirmed",
  ).length;

  const activities = services.filter((s) => s.category === "activity");
  const featured = activities.find((s) => s.featured) ?? activities[0];
  const otherActivities = activities.filter((s) => s !== featured);
  const cars = services.filter((s) => s.category === "car_rental");
  const stayServices = services.filter(
    (s) => s.category === "transfer" || s.category === "home_service",
  );

  // Healthcare and beauty: one card each, shown only when it has a published service.
  const careCards = [
    {
      id: "healthcare",
      filter: HEALTHCARE,
      cover: HEALTHCARE_COVER,
      title: t("healthcareTitle"),
      text: t("healthcareText"),
      show: services.some((s) => isHealthcare(s.category)),
    },
    {
      id: "beauty",
      filter: "beauty",
      cover: BEAUTY_COVER,
      title: t("beautyTitle"),
      text: t("beautyText"),
      show: services.some((s) => s.category === "beauty"),
    },
  ].filter((c) => c.show);

  // Hero headline = the guest's advantage, computed from the real discounts (never typed):
  // "experiences" only when an activity carries the top discount, otherwise the general form.
  // No discount anywhere → the property's own welcome title stays the headline.
  const maxBps = (list: GuestService[]) =>
    Math.max(
      0,
      ...list
        .filter((s) => s.priceFromMinor !== null)
        .map((s) => s.discountBps),
    );
  const activityBps = maxBps(activities);
  const anyBps = maxBps(services);
  const welcome = localized(property.welcome, locale);
  // The savings line (the hero's button) — null when nothing is discounted.
  const saveLine =
    activityBps > 0 && activityBps >= anyBps
      ? t("heroSave", { percent: percentNumber(activityBps, locale) })
      : anyBps > 0
        ? t("heroSaveAny", { percent: percentNumber(anyBps, locale) })
        : null;

  const base = `/p/${slug}`;
  // The savings button opens the whole catalogue ("Tout"), not only activities.
  const offersHref = `${base}/services`;
  const serviceHref = (s: GuestService) => `${base}/services/${s.id}`;
  const price = (s: GuestService) => <ServicePrice service={s} />;
  const helpHref = safeWhatsappLink(
    property.supportWhatsapp,
    th("whatsappMessage", { property: property.name }),
  );

  return (
    <div className="mx-auto min-h-dvh max-w-md bg-bg pb-24 text-ink">
      <TrackEvent type="page_view" slug={slug} />

      {/* ─── Hero ─── */}
      <header className="relative flex h-[24rem] flex-col text-white">
        <Photo
          src={property.coverImage}
          alt=""
          priority
          className="absolute inset-0"
          position="center 70%"
        />
        <div
          className="absolute inset-0"
          style={{
            background: HERO_GRADIENT,
          }}
        />
        <div className="relative flex items-center justify-between gap-2 px-5 pt-5">
          <LocagaLogo />
          <HeaderSwitches />
        </div>
        {/* Original hero: the property's welcome title on the photo; the savings button sits under it. */}
        <div className="relative mt-auto px-5 pb-10">
          <h1 className="font-display text-[2.75rem] leading-[1]">{welcome}</h1>
          <p className="mt-2 flex items-center gap-1.5 text-white/90">
            <MapPin className="size-4 shrink-0" aria-hidden /> {property.name} ·{" "}
            {property.neighborhood}
          </p>
        </div>
      </header>

      <main className="space-y-10 px-4">
        <div className="relative -mt-6 space-y-4">
          {saveLine && (
            <Link
              href={offersHref}
              className="flex min-h-14 items-center justify-between gap-3 rounded-[var(--radius-card)] bg-sunset px-5 font-bold text-on-sunset shadow-[0_18px_36px_-18px_rgb(13_34_49/0.6)] hover:brightness-110"
              data-testid="hero-save"
            >
              <span className="flex items-center gap-2.5">
                <Tag className="size-5 shrink-0" aria-hidden /> {saveLine}
              </span>
              <ChevronRight className="size-5 shrink-0" aria-hidden />
            </Link>
          )}
          {/* ─── Essentials ─── */}
          <section
            aria-labelledby="essentials"
            className="relative rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-[0_18px_40px_-20px_rgb(13_34_49/0.45)]"
          >
            <h2 id="essentials" className="sr-only">
              {t("essentials")}
            </h2>
            {property.wifiSsid && property.wifiPassword && (
              <>
                <div className="flex items-center gap-3">
                  <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-surface-2 text-primary">
                    <Wifi className="size-5" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      {t("wifi")} · {property.wifiSsid}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[1.05rem] font-medium">
                      {property.wifiPassword}
                    </p>
                  </div>
                </div>
                <div className="mt-4">
                  <CopyButton
                    value={property.wifiPassword}
                    label={t("copyPassword")}
                    copiedLabel={t("copied")}
                  />
                </div>
              </>
            )}
            {/* dl > div > (dt, dd): the only structure screen readers pair correctly. */}
            <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4 text-sm">
              <div>
                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <Clock className="size-4 text-accent-ink" aria-hidden />{" "}
                  {t("checkIn")}
                </dt>
                <dd className="pl-[1.375rem] font-semibold">
                  {t("checkInValue", { time: property.checkinTime })}
                </dd>
              </div>
              <div>
                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <KeyRound className="size-4 text-accent-ink" aria-hidden />{" "}
                  {t("checkOut")}
                </dt>
                <dd className="pl-[1.375rem] font-semibold">
                  {t("checkOutValue", { time: property.checkoutTime })}
                </dd>
              </div>
            </dl>
            <Link
              href={`${base}/guide`}
              className="mt-4 flex min-h-12 items-center justify-between rounded-2xl bg-surface-2 px-4 text-sm font-semibold"
            >
              <span className="flex items-center gap-2.5">
                <BookOpen className="size-4 text-primary" aria-hidden />{" "}
                {t("guideLink")}
              </span>
              <ChevronRight
                className="size-4 text-muted-foreground"
                aria-hidden
              />
            </Link>
          </section>
        </div>

        {/* ─── My requests (only once this phone has sent one) ─── */}
        {latest && (
          <Link
            href={`${base}/requests`}
            data-testid="home-my-requests"
            className="flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4 hover:border-primary/30"
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-surface-2 text-primary">
              <ClipboardList className="size-5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">
                {tm("homeTitle")} ·{" "}
                <span className="font-normal text-muted-foreground">
                  {tm("homeOpen", { count: openCount })}
                </span>
              </span>
              <span className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                <span className="truncate">
                  {tm("homeLatest", {
                    service: localized(latest.serviceTitle, locale),
                  })}
                </span>
                <RequestStatusChip
                  status={latest.status}
                  label={trs(`status_${latest.status}`)}
                />
              </span>
            </span>
            <ChevronRight
              className="size-5 shrink-0 text-muted-foreground"
              aria-hidden
            />
          </Link>
        )}

        {/* ─── Cars ─── */}
        {cars.length > 0 && (
          <section aria-labelledby="cars">
            <SectionHeader
              id="cars"
              eyebrow={t("carsEyebrow")}
              title={t("carsTitle")}
            />
            <ul className="grid grid-cols-2 gap-3">
              {cars.map((c) => (
                <li
                  key={c.id}
                  className="relative flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface transition-shadow has-[a:hover]:shadow-md"
                  data-testid="car-card"
                >
                  <Photo
                    src={c.image}
                    alt=""
                    className="h-32"
                    sizes="(max-width: 448px) 50vw, 224px"
                  />
                  <ServiceDiscountBadge
                    service={c}
                    className="absolute top-2 left-2"
                  />
                  <div className="flex flex-1 flex-col p-3.5">
                    <h3 className="font-bold">{localized(c.title, locale)}</h3>
                    <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      {typeof c.attributes.seats === "number" && (
                        <span className="flex items-center gap-1">
                          <Users className="size-3.5" aria-hidden />
                          {c.attributes.seats}
                        </span>
                      )}
                      {(c.attributes.gearbox === "manual" ||
                        c.attributes.gearbox === "automatic") && (
                        <span className="flex items-center gap-1">
                          <Settings2 className="size-3.5" aria-hidden />
                          {ts(`gearbox_${c.attributes.gearbox}`)}
                        </span>
                      )}
                      {c.attributes.airConditioning === true && (
                        <span className="flex items-center gap-1">
                          <Snowflake className="size-3.5" aria-hidden />
                          <span className="sr-only">
                            {ts("airConditioning")}
                          </span>
                          <span aria-hidden>A/C</span>
                        </span>
                      )}
                    </p>
                    <p className="mt-3 text-sm">{price(c)}</p>
                    {/* Stretched link: its ::after covers the whole card, so a tap on the photo,
                        name, details or price opens the car's page (one link for screen readers). */}
                    <Link
                      href={serviceHref(c)}
                      aria-label={`${t("request")} · ${localized(c.title, locale)}`}
                      className="mt-3 inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-3 text-sm font-bold text-on-primary after:absolute after:inset-0 after:rounded-[var(--radius-card)] hover:bg-primary-hover"
                    >
                      {t("request")}
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-3 px-1">
              <Reassurance>{t("carsReassurance")}</Reassurance>
            </div>
          </section>
        )}

        {/* ─── How it works ─── */}
        <section
          aria-labelledby="how"
          className="rounded-[var(--radius-card)] bg-surface-2 p-5"
        >
          <h2 id="how" className="font-display text-2xl">
            {t("howTitle")}
          </h2>
          <ol className="mt-4 space-y-4">
            {([1, 2, 3] as const).map((n) => (
              <li key={n} className="flex gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-on-primary">
                  {n}
                </span>
                <p className="pt-1 text-sm">
                  <span className="font-bold">{t(`howStep${n}Title`)}</span>{" "}
                  {t(`howStep${n}`)}
                </p>
              </li>
            ))}
          </ol>
          <div className="mt-4">
            <Reassurance>{tc("noCommitment")}</Reassurance>
          </div>
        </section>

        {/* ─── Experiences ─── */}
        {featured && (
          <section aria-labelledby="experiences">
            <SectionHeader
              id="experiences"
              eyebrow={t("experiencesEyebrow")}
              title={t("experiencesTitle")}
              action={
                <Link
                  href={`${base}/services?category=activity`}
                  className="pb-1 text-sm font-bold whitespace-nowrap text-primary underline-offset-4 hover:underline"
                >
                  {tc("seeAll")}
                </Link>
              }
            />
            <Link
              href={serviceHref(featured)}
              className="relative block overflow-hidden rounded-[var(--radius-card)] text-white"
            >
              <Photo
                src={featured.image}
                alt=""
                className="h-80"
                position="center 60%"
                sizes="(max-width: 448px) 100vw, 448px"
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    "linear-gradient(180deg, transparent 35%, var(--hero-overlay) 75%)",
                }}
              />
              <span className="absolute top-4 left-4 flex flex-wrap gap-2">
                <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-[#0d2231]">
                  {t("featuredBadge")}
                </span>
                <ServiceDiscountBadge
                  service={featured}
                  className="px-3 py-1"
                />
              </span>
              <div className="absolute inset-x-0 bottom-0 p-5">
                <h3 className="font-display text-[1.9rem] leading-tight">
                  {localized(featured.title, locale)}
                </h3>
                <p className="mt-1 text-sm text-white/90">
                  {localized(featured.summary, locale)}
                </p>
                <div className="mt-4 flex items-center justify-between gap-3">
                  {price(featured)}
                  <span className="inline-flex min-h-11 items-center rounded-full bg-white px-4 text-sm font-bold text-[#0d2231]">
                    {t("requestActivity")}
                  </span>
                </div>
              </div>
            </Link>

            {otherActivities.length > 0 && (
              <ul
                className="rail -mx-4 mt-4 flex gap-3 overflow-x-auto px-4 pb-1"
                aria-label={t("otherExperiences")}
              >
                {otherActivities.map((s) => (
                  <li key={s.id} className="w-60 shrink-0">
                    <Link
                      href={serviceHref(s)}
                      className="relative block overflow-hidden rounded-[var(--radius-card)] text-white"
                    >
                      <Photo
                        src={s.image}
                        alt=""
                        className="h-72"
                        sizes="240px"
                      />
                      <div
                        className="absolute inset-0"
                        style={{ background: CARD_GRADIENT }}
                      />
                      <ServiceDiscountBadge
                        service={s}
                        className="absolute top-3 left-3"
                      />
                      <div className="absolute inset-x-0 bottom-0 p-4">
                        <h3 className="text-lg leading-snug font-bold">
                          {localized(s.title, locale)}
                        </h3>
                        <p className="mt-0.5 text-xs text-white/85">
                          {localized(s.summary, locale)}
                        </p>
                        <p className="mt-2 text-sm">{price(s)}</p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {/* ─── In-stay services ─── */}
        {stayServices.length > 0 && (
          <section aria-labelledby="stay-services">
            <SectionHeader
              id="stay-services"
              eyebrow={t("servicesEyebrow")}
              title={t("servicesTitle")}
            />
            <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
              {stayServices.map((s) => {
                const Icon =
                  s.category === "transfer"
                    ? Plane
                    : s.priceUnit === "on_request"
                      ? Timer
                      : SprayCan;
                return (
                  <li key={s.id}>
                    <Link
                      href={serviceHref(s)}
                      className="flex min-h-20 items-center gap-3 p-3 hover:bg-surface-2"
                    >
                      <Photo
                        src={s.image}
                        alt=""
                        className="size-16 shrink-0 rounded-2xl"
                        sizes="64px"
                      />
                      <div className="min-w-0 flex-1">
                        <h3 className="flex items-center gap-1.5 font-bold">
                          <Icon
                            className="size-4 shrink-0 text-accent-ink"
                            aria-hidden
                          />
                          {localized(s.title, locale)}
                        </h3>
                        <p className="truncate text-xs text-muted-foreground">
                          {localized(s.summary, locale)}
                        </p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                          {price(s)}
                          <ServiceDiscountBadge service={s} />
                        </p>
                      </div>
                      <ChevronRight
                        className="size-5 shrink-0 text-muted-foreground"
                        aria-hidden
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* ─── Healthcare · Beauty (two full-width cards, large photo) ─── */}
        {careCards.length > 0 && (
          <div className="space-y-4">
            {careCards.map((c) => (
              <section key={c.id} aria-labelledby={c.id}>
                <Link
                  href={`${base}/services?category=${c.filter}`}
                  data-testid={`home-${c.id}`}
                  className="block overflow-hidden rounded-[var(--radius-card)] bg-gradient-to-br from-primary to-deep text-white"
                >
                  <Photo src={c.cover} alt="" className="aspect-[16/11]" />
                  <div className="p-5">
                    <h2
                      id={c.id}
                      className="font-display text-3xl leading-tight"
                    >
                      {c.title}
                    </h2>
                    <p className="mt-1 text-rail-ink">{c.text}</p>
                    <span className="inline-flex items-center gap-1 pt-3 font-bold text-gold-2">
                      {t("careCta")}
                      <ChevronRight className="size-4" aria-hidden />
                    </span>
                  </div>
                </Link>
              </section>
            ))}
          </div>
        )}

        {/* ─── Local guide (only once LOCAGA has published a place) ─── */}
        {localPlaces.length > 0 && (
          <Link
            href={`${base}/local`}
            data-testid="home-local-guide"
            className="flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4 hover:border-primary/30"
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-surface-2 text-primary">
              <MapPin className="size-5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{tl("homeTitle")}</span>
              <span className="mt-0.5 block text-sm text-muted-foreground">
                {tl("homeText")}
              </span>
            </span>
            <ChevronRight
              className="size-5 shrink-0 text-muted-foreground"
              aria-hidden
            />
          </Link>
        )}

        {/* ─── Apartment ─── */}
        {property.gallery.length > 0 && (
          <section aria-labelledby="apartment">
            <SectionHeader
              id="apartment"
              eyebrow={t("apartmentEyebrow")}
              title={t("apartmentTitle")}
            />
            <div className="grid h-56 grid-cols-3 grid-rows-2 gap-2 overflow-hidden rounded-[var(--radius-card)]">
              {property.gallery.slice(0, 3).map((src, i) => (
                <Photo
                  key={src}
                  src={src}
                  alt=""
                  className={i === 0 ? "col-span-2 row-span-2" : ""}
                  sizes={i === 0 ? "300px" : "150px"}
                />
              ))}
            </div>
            <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 px-1 text-sm text-muted-foreground">
              {property.bedrooms !== null && (
                <span className="flex items-center gap-1.5">
                  <BedDouble className="size-4" aria-hidden />{" "}
                  {t("bedrooms", { count: property.bedrooms })}
                </span>
              )}
              {property.maxGuests !== null && (
                <span className="flex items-center gap-1.5">
                  <Users className="size-4" aria-hidden />{" "}
                  {t("guests", { count: property.maxGuests })}
                </span>
              )}
            </p>
          </section>
        )}

        <footer className="space-y-1 pb-6 text-center text-xs text-muted-foreground">
          <p className="font-semibold">{tc("brandLine")}</p>
          <p>{tc("demoFooter")}</p>
        </footer>
      </main>

      <BottomNav slug={slug} active="home" whatsappHref={helpHref} />
    </div>
  );
}
