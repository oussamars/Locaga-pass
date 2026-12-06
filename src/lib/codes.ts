import { randomInt } from "node:crypto";

/**
 * Human-facing random identifiers. Uses crypto.randomInt (cryptographically secure)
 * and an alphabet without look-alike characters (no 0/O, 1/I/L), so codes are easy
 * to read aloud or type on a phone.
 */
export const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // 31 symbols

export function randomCode(length: number, alphabet = CODE_ALPHABET): string {
  let out = "";
  for (let i = 0; i < length; i++) out += alphabet[randomInt(alphabet.length)];
  return out;
}

/** QR URL slug, lowercase: 10 chars ≈ 8×10^14 combinations — not guessable. */
export const newPublicSlug = () => randomCode(10, "23456789abcdefghjkmnpqrstuvwxyz");

/** Service request reference shown to guests/staff, e.g. REQ-7K2P9X. */
export const newRequestReference = () => `REQ-${randomCode(6)}`;

/** Normalises a typed reference: uppercase, no spaces, canonical dashes. */
export function normalizeCode(input: string): string {
  return input.toUpperCase().replace(/[\s ]/g, "").replace(/[–—]/g, "-");
}
