import "server-only";
import { cookies } from "next/headers";
import { CURRENCY_COOKIE, parseCurrency, type Currency } from "@/lib/currency";

/** The guest's display currency for this request (MAD when nothing valid is stored). */
export async function getCurrency(): Promise<Currency> {
  return parseCurrency((await cookies()).get(CURRENCY_COOKIE)?.value);
}
