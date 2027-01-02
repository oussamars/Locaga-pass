"use server";

import { cookies } from "next/headers";
import { CURRENCY_COOKIE, isCurrency } from "@/lib/currency";

/** Stores the guest's display currency for a year. Only MAD, EUR and USD are accepted. */
export async function setCurrency(currency: string): Promise<void> {
  if (!isCurrency(currency)) return;
  const store = await cookies();
  store.set(CURRENCY_COOKIE, currency, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
}
