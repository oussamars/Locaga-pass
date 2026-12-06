/**
 * Demonstration data for LOCAGA Pass. Everything here is FICTIONAL demo content:
 * property names, prices, partners, stay codes. Clearly labelled "(démo)" in the UI.
 * Prices are indicative demo values (cleaning "dès 200 MAD" mirrors locaga.com).
 *
 * Public slugs and stay codes are FIXED so printed QR cards and the demo script keep
 * working after every reseed.
 */
import type { I18nList, I18nText, PropertyGuide, services } from "../src/db/schema";

/** A catalogue row as the database accepts it (minus the org, set by the seed). */
export type SeedService = Omit<typeof services.$inferInsert, "organizationId"> & { key: string };

const t = (fr: string, en: string): I18nText => ({ fr, en });
const l = (fr: string[], en: string[]): I18nList => ({ fr, en });

export const ORG = { slug: "locaga", name: "LOCAGA" } as const;

export const SUPPORT_WHATSAPP = "+212665663351";

export const DEMO_USERS = [
  { key: "admin", email: "admin@locaga.demo", displayName: "Équipe LOCAGA", role: "admin" as const },
  { key: "restaurant", email: "restaurant@locaga.demo", displayName: "Dar Tajine", role: "partner" as const, partner: "dar-tajine" },
  { key: "spa", email: "spa@locaga.demo", displayName: "Hammam Argan", role: "partner" as const, partner: "hammam-argan" },
];

const oceanGuide: PropertyGuide = {
  houseRules: l(
    ["Pas de fêtes ni d'événements", "Non-fumeur à l'intérieur (balcon autorisé)", "Silence après 22:00", "Animaux non admis"],
    ["No parties or events", "No smoking indoors (balcony allowed)", "Quiet hours after 10 pm", "No pets"],
  ),
  checkoutSteps: l(
    ["Laissez les clés dans la boîte à clés", "Fermez fenêtres et climatisation", "Videz la poubelle dans le local au rez-de-chaussée", "Prévenez-nous sur WhatsApp en partant"],
    ["Leave the keys in the key box", "Close windows and turn off the A/C", "Take the rubbish to the ground-floor bin room", "Send us a WhatsApp message when you leave"],
  ),
  parking: t("Place n° 12 au sous-sol (badge dans l'entrée). Parking public gratuit devant la résidence.", "Space no. 12 in the basement (badge by the entrance). Free public parking in front of the building."),
  appliances: l(
    ["Climatisation : télécommande dans le tiroir du salon", "Machine à laver : programme 40 °C recommandé", "Cafetière Nespresso et capsules offertes", "Fer et planche à repasser dans le placard de l'entrée"],
    ["Air conditioning: remote in the living-room drawer", "Washing machine: 40 °C programme recommended", "Nespresso machine with complimentary capsules", "Iron and ironing board in the hall cupboard"],
  ),
  contacts: [
    { label: t("Assistance LOCAGA (WhatsApp)", "LOCAGA support (WhatsApp)"), phone: SUPPORT_WHATSAPP },
    { label: t("Urgences (police)", "Emergency (police)"), phone: "19" },
    { label: t("Pompiers / ambulance", "Fire / ambulance"), phone: "15" },
  ],
};

export const PROPERTIES = [
  {
    key: "ocean",
    publicSlug: "k7m2q9xdpa",
    name: "Appartement Océan (démo)",
    neighborhood: "Marina d'Agadir",
    status: "published" as const,
    coverImage: "/demo/property-marina-living.jpg",
    gallery: ["/demo/locaga_1.avif", "/demo/property-marina-bedroom.jpg", "/demo/property-founty-kitchen.jpg"],
    welcome: t("Bienvenue chez vous à Agadir", "Welcome to your home in Agadir"),
    wifiSsid: "LOCAGA-Ocean-5G",
    wifiPassword: "soleil-agadir-2026",
    bedrooms: 2,
    maxGuests: 4,
    guide: oceanGuide,
  },
  {
    key: "terrace",
    publicSlug: "t4hz8n3wve",
    name: "Terrasse Taghazout Bay (démo)",
    neighborhood: "Taghazout Bay",
    status: "published" as const,
    coverImage: "/demo/property-taghazout-terrace.jpg",
    gallery: ["/demo/property-marina-bedroom.jpg"],
    welcome: t("Bienvenue face à l'océan", "Welcome by the ocean"),
    wifiSsid: "LOCAGA-Terrasse",
    wifiPassword: "vague-taghazout-26",
    bedrooms: 1,
    maxGuests: 2,
    guide: oceanGuide,
  },
  {
    key: "founty",
    publicSlug: "f9r2c6jmub",
    name: "Studio Founty (brouillon)",
    neighborhood: "Founty",
    status: "draft" as const, // unpublished on purpose: its QR must return 404
    coverImage: "/demo/property-founty-kitchen.jpg",
    gallery: [],
    welcome: t("Bienvenue", "Welcome"),
    wifiSsid: "LOCAGA-Founty",
    wifiPassword: "draft-not-public",
    bedrooms: 1,
    maxGuests: 2,
    guide: oceanGuide,
  },
];

export const SERVICES: SeedService[] = [
  {
    key: "camel",
    category: "activity" as const,
    provider: "AgadirVisit",
    title: t("Dromadaires au coucher du soleil", "Sunset camel ride"),
    summary: t("2 h sur la plage · thé à la menthe · prise en charge", "2 h on the beach · mint tea · pick-up"),
    description: t(
      "Une balade paisible à dos de dromadaire le long de la plage au coucher du soleil, suivie d'un thé à la menthe.",
      "A peaceful camel ride along the beach at sunset, followed by Moroccan mint tea.",
    ),
    inclusions: l(["Prise en charge à l'appartement", "Guide local", "Thé à la menthe"], ["Pick-up from the apartment", "Local guide", "Mint tea"]),
    image: "/demo/activity-camel.jpg",
    priceFromMinor: 38_000,
    priceUnit: "per_person" as const,
    attributes: { durationHours: 2 },
    featured: true,
    sortOrder: 1,
  },
  {
    key: "quad",
    category: "activity" as const,
    provider: "AgadirVisit",
    title: t("Quad dans les dunes", "Quad biking in the dunes"),
    summary: t("2 h · prise en charge incluse", "2 h · pick-up included"),
    description: t(
      "Pilotez votre quad à travers les dunes dorées aux portes d'Agadir, avec un guide local et une pause thé.",
      "Ride a quad through the golden dunes just outside Agadir, with a local guide and a tea break.",
    ),
    inclusions: l(["Transport aller-retour", "Casque et équipement", "Guide + thé à la menthe"], ["Return transport", "Helmet and gear", "Guide + mint tea"]),
    image: "/demo/activity-quad.jpg",
    priceFromMinor: 55_000,
    priceUnit: "per_person" as const,
    attributes: { durationHours: 2 },
    featured: false,
    sortOrder: 2,
  },
  {
    key: "surf",
    category: "activity" as const,
    provider: "AgadirVisit",
    title: t("Cours de surf à Tamraght", "Surf lesson in Tamraght"),
    summary: t("2 h · tous niveaux", "2 h · all levels"),
    description: t("Cours avec moniteur diplômé, planche et combinaison fournies.", "Lesson with a certified instructor, board and wetsuit provided."),
    inclusions: l(["Planche et combinaison", "Moniteur diplômé"], ["Board and wetsuit", "Certified instructor"]),
    image: "/demo/activity-surf.jpg",
    priceFromMinor: 45_000,
    priceUnit: "per_person" as const,
    attributes: { durationHours: 2 },
    featured: false,
    sortOrder: 3,
  },
  {
    key: "boat",
    category: "activity" as const,
    provider: "AgadirVisit",
    title: t("Sortie en mer & dauphins", "Boat trip & dolphins"),
    summary: t("4 h · en groupe", "4 h · group trip"),
    description: t("Excursion en bateau le long de la côte, avec observation des dauphins selon la saison.", "Boat excursion along the coast, with dolphin watching depending on the season."),
    inclusions: l(["Gilets de sauvetage", "Boissons fraîches"], ["Life jackets", "Cold drinks"]),
    image: "/demo/activity-boat.jpg",
    priceFromMinor: 55_000,
    priceUnit: "per_person" as const,
    attributes: { durationHours: 4 },
    featured: false,
    sortOrder: 4,
  },
  {
    key: "sandero",
    category: "car_rental" as const,
    provider: "LOCAGA Cars",
    title: t("Dacia Sandero", "Dacia Sandero"),
    summary: t("5 places · manuelle · clim", "5 seats · manual · A/C"),
    description: t("Citadine économique, idéale pour Agadir et la côte.", "Economical city car, ideal for Agadir and the coast."),
    inclusions: l(["Assurance de base", "Livraison possible à l'appartement"], ["Basic insurance", "Delivery to the apartment possible"]),
    image: "/demo/car-sandero.jpg",
    priceFromMinor: 30_000,
    priceUnit: "per_day" as const,
    attributes: { seats: 5, gearbox: "manual", airConditioning: true },
    featured: false,
    sortOrder: 10,
  },
  {
    key: "suv",
    category: "car_rental" as const,
    provider: "LOCAGA Cars",
    title: t("SUV 4x4", "4x4 SUV"),
    summary: t("5 places · automatique · clim", "5 seats · automatic · A/C"),
    description: t("Confort et espace pour explorer l'arrière-pays et le désert.", "Comfort and space to explore the hinterland and the desert."),
    inclusions: l(["Assurance de base", "Livraison possible à l'appartement"], ["Basic insurance", "Delivery to the apartment possible"]),
    image: "/demo/car-suv.jpg",
    priceFromMinor: 65_000,
    priceUnit: "per_day" as const,
    attributes: { seats: 5, gearbox: "automatic", airConditioning: true },
    featured: false,
    sortOrder: 11,
  },
  {
    key: "transfer",
    category: "transfer" as const,
    provider: "LOCAGA",
    title: t("Transfert aéroport", "Airport transfer"),
    summary: t("Agadir Al Massira ↔ appartement", "Agadir Al Massira ↔ apartment"),
    description: t("Chauffeur privé à l'arrivée ou au départ, suivi de votre vol inclus.", "Private driver on arrival or departure, flight tracking included."),
    inclusions: l(["Accueil avec pancarte", "Suivi du vol"], ["Meet & greet sign", "Flight tracking"]),
    image: "/demo/transfer-airport.jpg",
    priceFromMinor: 35_000,
    priceUnit: "per_trip" as const,
    attributes: {},
    featured: false,
    sortOrder: 20,
  },
  {
    key: "cleaning",
    category: "home_service" as const,
    provider: "LOCAGA",
    title: t("Ménage pendant le séjour", "Mid-stay cleaning"),
    summary: t("Linge frais inclus sur demande", "Fresh linen on request"),
    description: t("Ménage complet de l'appartement pendant votre séjour.", "Full cleaning of the apartment during your stay."),
    inclusions: l(["Ménage complet", "Changement du linge (+30 MAD)"], ["Full cleaning", "Linen change (+30 MAD)"]),
    image: "/demo/service-cleaning.jpg",
    priceFromMinor: 20_000,
    priceUnit: "flat" as const,
    attributes: {},
    featured: false,
    sortOrder: 21,
  },
  {
    key: "late-checkout",
    category: "home_service" as const,
    provider: "LOCAGA",
    title: t("Départ tardif", "Late check-out"),
    summary: t("Selon disponibilité, jusqu'à 14:00", "Subject to availability, until 2 pm"),
    description: t("Profitez de l'appartement plus longtemps le jour du départ.", "Enjoy the apartment longer on your departure day."),
    inclusions: l([], []),
    image: "/demo/property-marina-bedroom.jpg",
    priceFromMinor: null,
    priceUnit: "on_request" as const,
    attributes: {},
    featured: false,
    sortOrder: 22,
  },
  {
    key: "draft-hammam-tour",
    category: "activity" as const,
    provider: "AgadirVisit",
    title: t("Visite du souk (brouillon)", "Souk tour (draft)"),
    summary: t("Non publié", "Unpublished"),
    description: t("Service en préparation — ne doit pas apparaître aux invités.", "Service in preparation — must not be visible to guests."),
    inclusions: l([], []),
    image: null,
    priceFromMinor: 25_000,
    priceUnit: "per_person" as const,
    attributes: {},
    featured: false,
    sortOrder: 99,
    status: "draft" as const,
  },
];

export const PARTNERS = [
  {
    key: "dar-tajine",
    name: "Dar Tajine (démo)",
    category: "restaurant",
    description: t("Cuisine marocaine traditionnelle à 5 minutes de la Marina.", "Traditional Moroccan cuisine 5 minutes from the Marina."),
    address: "Marina d'Agadir (adresse de démonstration)",
    image: "/demo/partner-restaurant.jpg",
    offer: {
      title: t("-10 % sur l'addition", "10% off the bill"),
      description: t("Réservé aux invités LOCAGA, sur présentation du coupon.", "For LOCAGA guests, on presentation of the coupon."),
      discountBps: 1000,
      commissionType: "percent" as const,
      commissionBps: 1000,
      commissionFixedMinor: null,
    },
  },
  {
    key: "hammam-argan",
    name: "Hammam Argan (démo)",
    category: "spa",
    description: t("Hammam traditionnel et massages à l'huile d'argan.", "Traditional hammam and argan-oil massages."),
    address: "Founty (adresse de démonstration)",
    image: null,
    offer: {
      title: t("-15 % sur les soins", "15% off treatments"),
      description: t("Hammam + gommage ou massage, sur présentation du coupon.", "Hammam + scrub or massage, on presentation of the coupon."),
      discountBps: 1500,
      commissionType: "fixed" as const,
      commissionBps: null,
      commissionFixedMinor: 3_000, // 30 MAD referral fee per redemption
    },
  },
];

/** Stay codes for the demo, easy to read aloud. Valid from yesterday to +5 days after each reseed. */
export const STAYS = [
  { property: "ocean", code: "SURF-4242", label: "Séjour démo — Océan" },
  { property: "terrace", code: "DUNE-7373", label: "Séjour démo — Terrasse" },
];
