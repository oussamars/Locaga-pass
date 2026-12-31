import type { PropertyFormInitial } from "@/components/admin/property-form";
import type { ServiceFormInitial } from "@/components/admin/service-form";
import type { properties, services } from "@/db/schema";
import { DEMO_SUPPORT_WHATSAPP } from "@/lib/whatsapp";

/** Converts database rows into the flat string values the admin forms edit. */

type PropertyRow = typeof properties.$inferSelect;
type ServiceRow = typeof services.$inferSelect;

const join = (items: string[]) => items.join("\n");
const str = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n));

export function toPropertyFormInitial(p: PropertyRow | null): PropertyFormInitial {
  return {
    name: p?.name ?? "",
    neighborhood: p?.neighborhood ?? "",
    status: p?.status ?? "draft",
    welcomeFr: p?.welcome.fr ?? "Bienvenue chez vous à Agadir",
    welcomeEn: p?.welcome.en ?? "Welcome to your home in Agadir",
    wifiSsid: p?.wifiSsid ?? "",
    wifiPassword: p?.wifiPassword ?? "",
    checkinTime: p?.checkinTime ?? "15:00",
    checkoutTime: p?.checkoutTime ?? "11:00",
    bedrooms: str(p?.bedrooms),
    maxGuests: str(p?.maxGuests),
    supportWhatsapp: p?.supportWhatsapp ?? DEMO_SUPPORT_WHATSAPP,
    houseRulesFr: join(p?.guide.houseRules.fr ?? []),
    houseRulesEn: join(p?.guide.houseRules.en ?? []),
    checkoutStepsFr: join(p?.guide.checkoutSteps.fr ?? []),
    checkoutStepsEn: join(p?.guide.checkoutSteps.en ?? []),
    appliancesFr: join(p?.guide.appliances.fr ?? []),
    appliancesEn: join(p?.guide.appliances.en ?? []),
    parkingFr: p?.guide.parking.fr ?? "",
    parkingEn: p?.guide.parking.en ?? "",
    contacts: join((p?.guide.contacts ?? []).map((c) => `${c.label.fr} | ${c.label.en} | ${c.phone}`)),
    coverImage: p?.coverImage ? [p.coverImage] : [],
    gallery: p?.gallery ?? [],
  };
}

const toMadInput = (minor: number | null) => (minor === null ? "" : minor % 100 === 0 ? String(minor / 100) : (minor / 100).toFixed(2));

export function toServiceFormInitial(s: ServiceRow | null): ServiceFormInitial {
  const a = s?.attributes ?? {};
  return {
    category: s?.category ?? "activity",
    provider: s?.provider ?? "",
    titleFr: s?.title.fr ?? "",
    titleEn: s?.title.en ?? "",
    summaryFr: s?.summary.fr ?? "",
    summaryEn: s?.summary.en ?? "",
    descriptionFr: s?.description.fr ?? "",
    descriptionEn: s?.description.en ?? "",
    inclusionsFr: join(s?.inclusions.fr ?? []),
    inclusionsEn: join(s?.inclusions.en ?? []),
    priceUnit: s?.priceUnit ?? "per_person",
    price: toMadInput(s?.priceFromMinor ?? null),
    discount: !s?.discountBps ? "" : s.discountBps % 100 === 0 ? String(s.discountBps / 100) : (s.discountBps / 100).toString(),
    margin: s?.marginBps == null ? "" : String(s.marginBps / 100),
    status: s?.status ?? "draft",
    sortOrder: str(s?.sortOrder ?? 0),
    durationHours: typeof a.durationHours === "number" ? String(a.durationHours) : "",
    seats: typeof a.seats === "number" ? String(a.seats) : "",
    gearbox: typeof a.gearbox === "string" ? a.gearbox : "",
    image: s?.image ? [s.image] : [],
    featured: s?.featured ?? false,
    airConditioning: a.airConditioning === true,
    consultation: a.consultation === true,
  };
}
