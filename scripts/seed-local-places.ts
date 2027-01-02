import type { localPlaces } from "../src/db/schema";
import { mapSearchUrl } from "../src/lib/local-places";

/**
 * Demo places for the local guide. Beaches and supermarkets are real and widely known;
 * restaurants and pharmacies are fictional, marked "(démo)" whose link is a plain map
 * search, because LOCAGA has to choose its own favourites. No hours, ratings or phone
 * numbers: we have not verified any.
 */
export const LOCAL_PLACES: Omit<typeof localPlaces.$inferInsert, "organizationId">[] = [
  {
    category: "restaurant",
    name: "Table de poissons (démo)",
    description: { fr: "Poisson grillé du jour et fruits de mer, à partager en famille ou entre amis.", en: "Grilled fish of the day and seafood, to share with family or friends." },
    area: "Agadir",
    mapUrl: mapSearchUrl("restaurant poisson Agadir"),
    image: "/demo/local-restaurant-fish.jpg",
  },
  {
    category: "restaurant",
    name: "Cuisine marocaine (démo)",
    description: { fr: "Tajines, couscous et thé à la menthe dans une ambiance traditionnelle.", en: "Tagines, couscous and mint tea in a traditional setting." },
    area: "Agadir",
    mapUrl: mapSearchUrl("restaurant marocain Agadir"),
    image: "/demo/local-restaurant-moroccan.jpg",
  },
  {
    category: "restaurant",
    name: "Café du matin (démo)", // draft on purpose: shows that guests don't see it
    description: { fr: "Petit-déjeuner marocain, msemen et jus d'orange.", en: "Moroccan breakfast, msemen and orange juice." },
    area: "Agadir",
    mapUrl: mapSearchUrl("café Agadir"),
    status: "draft",
  },
  {
    category: "beach",
    name: "Plage d'Agadir",
    description: { fr: "La grande plage de sable de la ville.", en: "The city's long sandy beach." },
    area: "Agadir",
    mapUrl: mapSearchUrl("Plage d'Agadir"),
    image: "/demo/agadir-beach.jpg",
  },
  {
    category: "beach",
    name: "Plage de Taghazout",
    description: { fr: "La plage d'un village de pêcheurs connu pour le surf, au nord d'Agadir.", en: "The beach of a fishing village known for surfing, north of Agadir." },
    area: "Taghazout",
    mapUrl: mapSearchUrl("Plage de Taghazout"),
    image: "/demo/local-beach-taghazout.jpg",
  },
  {
    category: "beach",
    name: "Plage d'Imi Ouaddar",
    description: { fr: "Une plage de sable sur la côte, au nord d'Agadir.", en: "A sandy beach on the coast north of Agadir." },
    area: "Imi Ouaddar",
    mapUrl: mapSearchUrl("Plage Imi Ouaddar"),
    image: "/demo/local-beach-imi-ouaddar.jpg",
  },
  {
    category: "pharmacy",
    name: "Pharmacie du quartier (démo)",
    description: { fr: "Médicaments, crème solaire et conseils. La carte montre les pharmacies d'Agadir.", en: "Medicines, sun cream and advice. The map shows pharmacies in Agadir." },
    area: "Agadir",
    mapUrl: mapSearchUrl("pharmacie Agadir"),
    image: "/demo/local-pharmacy.jpg",
  },
  {
    category: "supermarket",
    name: "Marjane",
    description: { fr: "Un hypermarché pour les grandes courses.", en: "A hypermarket for a big shop." },
    area: "Agadir",
    mapUrl: mapSearchUrl("Marjane Agadir"),
    image: "/demo/local-supermarket-marjane.jpg",
  },
  {
    category: "supermarket",
    name: "Carrefour",
    description: { fr: "Plusieurs magasins en ville : choisissez sur la carte.", en: "Several stores in the city: choose one on the map." },
    area: "Agadir",
    mapUrl: mapSearchUrl("Carrefour Agadir"),
    image: "/demo/local-supermarket-carrefour.jpg",
  },
].map((place, i) => ({ status: "published", sortOrder: i, ...place }) as Omit<typeof localPlaces.$inferInsert, "organizationId">);
