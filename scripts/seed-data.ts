/**
 * Demonstration data for LOCAGA Pass. Everything here is FICTIONAL demo content:
 * property names, prices and accounts. Clearly labelled "(démo)" in the UI.
 * Prices are indicative demo values (cleaning "dès 200 MAD" mirrors locaga.com).
 *
 * Public slugs are FIXED so printed QR cards and the demo script keep working after
 * every reseed.
 */
import type { I18nList, I18nText, PropertyGuide, services } from "../src/db/schema";

/** A catalogue row as the database accepts it (minus the org, set by the seed). */
export type SeedService = Omit<typeof services.$inferInsert, "organizationId"> & { key: string };

const t = (fr: string, en: string): I18nText => ({ fr, en });
const l = (fr: string[], en: string[]): I18nList => ({ fr, en });

export const ORG = { slug: "locaga", name: "LOCAGA" } as const;

export const SUPPORT_WHATSAPP = "+212665663351";

export const DEMO_USERS = [
  { email: "admin@locaga.demo", displayName: "Équipe LOCAGA", role: "admin" as const },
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
    gallery: ["/demo/property-marina-bedroom.jpg", "/demo/property-founty-kitchen.jpg", "/demo/property-taghazout-terrace.jpg"],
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

/**
 * LOCAGA margin per category (owner's figures, 2026-12-08): the share of what the guest pays
 * that LOCAGA keeps. LOCAGA's own services (cars, home services) 100 %, transfers 20 %,
 * activities run by outside operators 10 %. Staff can still change it per service in the admin.
 */
export const MARGIN_BPS_BY_CATEGORY = {
  car_rental: 10_000,
  home_service: 10_000,
  transfer: 2_000,
  activity: 1_000,
  // Healthcare and beauty (owner, 2026-12-31: "10 to 15 %"), services run by partner practitioners.
  health: 1_000,
  dental: 1_500,
  medical_aesthetics: 1_500,
  beauty: 1_500,
} as const;

const CORE_SERVICES: SeedService[] = [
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
    discountBps: 1_000, // −10 % avec LOCAGA (demo)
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
    discountBps: 1000, // −10 % avec LOCAGA (demo)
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
    discountBps: 1000, // −10 % avec LOCAGA (demo)
    priceUnit: "per_person" as const,
    attributes: { durationHours: 2 },
    featured: false,
    sortOrder: 3,
  },
  {
    key: "yacht",
    category: "activity" as const,
    provider: "AgadirVisit",
    title: t("Sortie en yacht au coucher du soleil", "Sunset yacht trip"),
    summary: t("3 h · départ de la Marina", "3 h · from the Marina"),
    description: t(
      "Embarquez à la Marina d'Agadir pour une sortie en yacht le long de la baie, baignade et coucher du soleil en mer.",
      "Board at Agadir Marina for a yacht trip along the bay, with a swim stop and the sunset at sea.",
    ),
    inclusions: l(["Skipper", "Boissons fraîches", "Gilets de sauvetage"], ["Skipper", "Cold drinks", "Life jackets"]),
    image: "/demo/yacht_locaga_service.jpg",
    priceFromMinor: 90_000,
    discountBps: 1000, // −10 % avec LOCAGA (demo)
    priceUnit: "per_person" as const,
    attributes: { durationHours: 3 },
    featured: false,
    sortOrder: 4,
  },
  {
    key: "paragliding",
    category: "activity" as const,
    provider: "AgadirVisit",
    title: t("Parapente en biplace", "Tandem paragliding"),
    summary: t("≈ 20 min de vol · avec moniteur", "≈ 20 min flight · with an instructor"),
    description: t(
      "Vol en biplace avec un moniteur diplômé au-dessus de la côte. Aucune expérience nécessaire ; le vol dépend de la météo.",
      "Tandem flight with a certified instructor above the coast. No experience needed; flights depend on the weather.",
    ),
    inclusions: l(["Moniteur diplômé", "Équipement de sécurité", "Transport aller-retour"], ["Certified instructor", "Safety equipment", "Return transport"]),
    image: "/demo/Parapente_locaga_service.jpg",
    priceFromMinor: 70_000,
    discountBps: 1_000, // −10 % avec LOCAGA (demo)
    priceUnit: "per_person" as const,
    attributes: { durationHours: 2 },
    featured: false,
    sortOrder: 5,
  },
  {
    key: "jetski",
    category: "activity" as const,
    provider: "AgadirVisit",
    title: t("Jet-ski", "Jet ski"),
    summary: t("30 min · gilet fourni", "30 min · life jacket provided"),
    description: t(
      "Trente minutes de jet-ski en mer, après un briefing de sécurité. Accessible aux débutants.",
      "Thirty minutes of jet skiing at sea, after a safety briefing. Suitable for beginners.",
    ),
    inclusions: l(["Briefing de sécurité", "Gilet de sauvetage", "Carburant"], ["Safety briefing", "Life jacket", "Fuel"]),
    image: "/demo/jetski_locaga_service.jpg",
    priceFromMinor: 50_000,
    discountBps: 1_500, // −15 % avec LOCAGA (demo)
    priceUnit: "per_person" as const,
    attributes: {}, // 30 min: durations are whole hours, so it lives in the summary
    featured: false,
    sortOrder: 6,
  },
  {
    key: "balloon",
    category: "activity" as const,
    provider: "AgadirVisit",
    title: t("Montgolfière au lever du soleil", "Sunrise hot-air balloon"),
    summary: t("≈ 1 h de vol · petit-déjeuner", "≈ 1 h flight · breakfast"),
    description: t(
      "Décollage à l'aube pour environ une heure de vol, puis petit-déjeuner à l'atterrissage. Départ très tôt le matin.",
      "Take-off at dawn for about an hour in the air, then breakfast after landing. Very early start.",
    ),
    inclusions: l(["Vol d'environ 1 h", "Petit-déjeuner", "Transport aller-retour"], ["About 1 h flight", "Breakfast", "Return transport"]),
    image: "/demo/baloon_locaga_service.jpg",
    priceFromMinor: 200_000,
    discountBps: 1_500, // −15 % avec LOCAGA (demo)
    priceUnit: "per_person" as const,
    attributes: { durationHours: 4 },
    featured: false,
    sortOrder: 7,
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
    discountBps: 1_500, // −15 % avec LOCAGA (demo)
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
    discountBps: 1000, // −10 % avec LOCAGA (demo)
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
    discountBps: 1000, // −10 % avec LOCAGA (demo)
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
    image: "/demo/service-cleaning_2.jpg",
    priceFromMinor: 20_000,
    discountBps: 1000, // −10 % avec LOCAGA (demo)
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

/**
 * Healthcare (6 services) and Beauty (4), added 2026-12-31. FICTIONAL demo content: no real clinic, no practitioner
 * name or qualification, no promised result. Prices are indicative demo "from" prices; for
 * consultation services the page says the practitioner confirms suitability and final price.
 * Photos: sources in public/demo/CREDITS.md, to replace before real guests see them.
 */
const GP = "Cabinet médical partenaire (démo)";
const DENTAL = "Clinique dentaire partenaire (démo)";
const AESTHETIC = "Centre d'esthétique partenaire (démo)";
const BEAUTY = "Institut de beauté partenaire (démo)";
const consultation = { consultation: true } as const;

export const HEALTH_BEAUTY_SERVICES: SeedService[] = [
  {
    key: "gp",
    category: "health",
    provider: GP,
    title: t("Médecin généraliste", "General practitioner"),
    summary: t("Consultation au cabinet ou visite à domicile", "Consultation at the practice or home visit"),
    description: t(
      "Un souci de santé pendant votre séjour ? Nous organisons un rendez-vous avec un médecin généraliste partenaire, au cabinet ou à l'appartement.",
      "Feeling unwell during your stay? We arrange an appointment with a partner general practitioner, at the practice or at the apartment.",
    ),
    inclusions: l(
      ["Prise de rendez-vous par LOCAGA", "Consultation en français ou en anglais selon disponibilité", "Visite à domicile sur demande"],
      ["Appointment arranged by LOCAGA", "Consultation in French or English, subject to availability", "Home visit on request"],
    ),
    image: "/demo/health-gp.jpg",
    priceFromMinor: 30_000,
    discountBps: 500, // −5 % avec LOCAGA (demo)
    priceUnit: "flat",
    attributes: consultation,
    featured: false,
    sortOrder: 30,
  },
  {
    key: "veneers",
    category: "dental",
    provider: DENTAL,
    title: t("Hollywood Smile / Facettes dentaires", "Hollywood Smile / Veneers"),
    summary: t("Bilan du sourire et devis personnalisé", "Smile assessment and personalised quote"),
    description: t(
      "Facettes dentaires pour harmoniser la forme et la teinte du sourire. Prix indicatif par dent : le nombre de facettes, le matériau et le prix final sont définis par le dentiste après consultation.",
      "Dental veneers to even out the shape and shade of your smile. Indicative price per tooth: the number of veneers, the material and the final price are set by the dentist after a consultation.",
    ),
    inclusions: l(["Première consultation et bilan", "Devis détaillé avant tout soin"], ["First consultation and assessment", "Detailed quote before any treatment"]),
    image: "/demo/dental-veneers.jpg",
    priceFromMinor: 250_000,
    discountBps: 1_000, // −10 % avec LOCAGA (demo)
    priceUnit: "flat",
    attributes: consultation,
    featured: false,
    sortOrder: 31,
  },
  {
    key: "whitening",
    category: "dental",
    provider: DENTAL,
    title: t("Blanchiment dentaire", "Teeth whitening"),
    summary: t("Séance au cabinet, environ 1 h 30", "In-clinic session, about 1.5 hours"),
    description: t(
      "Blanchiment réalisé au cabinet par un dentiste partenaire. Le dentiste vérifie d'abord que le soin vous convient ; le résultat varie selon chaque personne.",
      "Whitening done in the clinic by a partner dentist. The dentist first checks that the treatment is suitable for you; results vary from person to person.",
    ),
    inclusions: l(["Examen préalable", "Séance de blanchiment au cabinet"], ["Check-up beforehand", "In-clinic whitening session"]),
    image: "/demo/dental-whitening.jpg",
    priceFromMinor: 200_000,
    discountBps: 1_000, // −10 % avec LOCAGA (demo)
    priceUnit: "flat",
    attributes: consultation,
    featured: false,
    sortOrder: 32,
  },
  {
    key: "implants",
    category: "dental",
    provider: DENTAL,
    title: t("Implants dentaires", "Dental implants"),
    summary: t("Consultation, examen et plan de traitement", "Consultation, examination and treatment plan"),
    description: t(
      "Remplacement d'une ou plusieurs dents par implant. Prix indicatif par implant : le plan de traitement, le calendrier et le prix final sont établis par le dentiste après examen.",
      "Replacing one or more teeth with implants. Indicative price per implant: the treatment plan, timeline and final price are set by the dentist after an examination.",
    ),
    inclusions: l(["Première consultation", "Plan de traitement et devis écrit"], ["First consultation", "Treatment plan and written quote"]),
    image: "/demo/dental-implants.jpg",
    priceFromMinor: 600_000,
    discountBps: 1_000, // −10 % avec LOCAGA (demo)
    priceUnit: "flat",
    attributes: consultation,
    featured: false,
    sortOrder: 33,
  },
  {
    key: "hair-transplant",
    category: "medical_aesthetics",
    provider: AESTHETIC,
    title: t("Greffe capillaire", "Hair transplant"),
    summary: t("Consultation et devis avec un médecin partenaire", "Consultation and quote with a partner doctor"),
    description: t(
      "Greffe de cheveux dans un centre partenaire. Une consultation médicale est obligatoire : le médecin évalue si l'intervention vous convient et fixe la technique et le prix final.",
      "Hair transplant at a partner centre. A medical consultation is required: the doctor assesses whether the procedure is suitable for you and sets the technique and the final price.",
    ),
    inclusions: l(["Consultation médicale préalable", "Devis personnalisé"], ["Medical consultation beforehand", "Personalised quote"]),
    image: "/demo/aesthetic-hair-transplant.jpg",
    priceFromMinor: 1_800_000,
    discountBps: 1_000, // −10 % avec LOCAGA (demo)
    priceUnit: "flat",
    attributes: consultation,
    featured: false,
    sortOrder: 34,
  },
  {
    key: "rhinoplasty",
    category: "medical_aesthetics",
    provider: AESTHETIC,
    title: t("Rhinoplastie", "Rhinoplasty"),
    summary: t("Consultation avec un chirurgien partenaire", "Consultation with a partner surgeon"),
    description: t(
      "Chirurgie esthétique du nez. Une ou plusieurs consultations sont nécessaires : le chirurgien décide si l'intervention est possible et en fixe les conditions, le calendrier et le prix final.",
      "Cosmetic nose surgery. One or more consultations are needed: the surgeon decides whether the procedure is possible and sets its conditions, timeline and final price.",
    ),
    inclusions: l(["Consultation chirurgicale", "Devis écrit avant toute décision"], ["Surgical consultation", "Written quote before any decision"]),
    image: "/demo/aesthetic-rhinoplasty.jpg",
    priceFromMinor: 2_500_000,
    discountBps: 500, // −5 % avec LOCAGA (demo)
    priceUnit: "flat",
    attributes: consultation,
    featured: false,
    sortOrder: 35,
  },
  {
    key: "facial",
    category: "beauty",
    provider: BEAUTY,
    title: t("Soins du visage", "Facial treatments"),
    summary: t("Nettoyage, hydratation, éclat · 1 h", "Cleansing, hydration, glow · 1 h"),
    description: t(
      "Soin du visage non médical adapté à votre type de peau : nettoyage, gommage, masque et hydratation.",
      "Non-medical facial adapted to your skin type: cleansing, exfoliation, mask and hydration.",
    ),
    inclusions: l(["Diagnostic de peau", "Soin complet d'environ 1 h"], ["Skin check", "Full treatment of about 1 hour"]),
    image: "/demo/aesthetic-facial.jpg",
    priceFromMinor: 45_000,
    discountBps: 1_000, // −10 % avec LOCAGA (demo)
    priceUnit: "per_person",
    attributes: { durationHours: 1 }, // non-medical facial: ordinary booking (staff can switch it)
    featured: false,
    sortOrder: 36,
  },
  {
    key: "hair-makeup",
    category: "beauty",
    provider: BEAUTY,
    title: t("Coiffure femme et maquillage", "Women's hair & makeup"),
    summary: t("Brushing, coiffage, maquillage de soirée", "Blow-dry, styling, evening makeup"),
    description: t(
      "Coiffure et maquillage dans un salon partenaire, pour une soirée, un événement ou simplement pour vous faire plaisir.",
      "Hair and makeup at a partner salon, for an evening out, an event or simply a treat.",
    ),
    inclusions: l(["Coiffage", "Maquillage"], ["Hair styling", "Makeup"]),
    image: "/demo/beauty-hair-makeup.jpg",
    priceFromMinor: 50_000,
    discountBps: 1_000, // −10 % avec LOCAGA (demo)
    priceUnit: "per_person",
    attributes: { durationHours: 2 },
    featured: false,
    sortOrder: 37,
  },
  {
    key: "nails",
    category: "beauty",
    provider: BEAUTY,
    title: t("Manucure et pédicure", "Manicure & pedicure"),
    summary: t("Soin des mains et des pieds, pose de vernis", "Hand and foot care, polish"),
    description: t(
      "Manucure et pédicure dans un institut partenaire, avec pose de vernis classique ou semi-permanent.",
      "Manicure and pedicure at a partner beauty salon, with classic or gel polish.",
    ),
    inclusions: l(["Manucure", "Pédicure", "Pose de vernis"], ["Manicure", "Pedicure", "Polish"]),
    image: "/demo/beauty-nails.jpg",
    priceFromMinor: 30_000,
    discountBps: 1_000, // −10 % avec LOCAGA (demo)
    priceUnit: "per_person",
    attributes: { durationHours: 2 },
    featured: false,
    sortOrder: 38,
  },
  {
    key: "beauty-home",
    category: "beauty",
    provider: BEAUTY,
    title: t("Soins de beauté à domicile", "Beauty services at home"),
    summary: t("Une esthéticienne vient à l'appartement", "A beautician comes to the apartment"),
    description: t(
      "Soins de beauté dans le confort de l'appartement : manucure, épilation, soin du visage ou coiffure, selon vos envies.",
      "Beauty treatments in the comfort of the apartment: manicure, waxing, facial or hair styling, as you prefer.",
    ),
    inclusions: l(["Déplacement à l'appartement", "Matériel fourni"], ["Travel to the apartment", "Equipment provided"]),
    image: "/demo/beauty-at-home.jpg",
    priceFromMinor: 45_000,
    discountBps: 1_000, // −10 % avec LOCAGA (demo)
    priceUnit: "per_person",
    attributes: { durationHours: 2 },
    featured: false,
    sortOrder: 39,
  },
];

export const SERVICES: SeedService[] = [...CORE_SERVICES, ...HEALTH_BEAUTY_SERVICES];
