import { createHash, randomInt } from "node:crypto";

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

/** Coupon code, e.g. LOC-7K2P-9XQM (31^8 ≈ 8.5×10^11 combinations). */
export const newCouponCode = () => `LOC-${randomCode(4)}-${randomCode(4)}`;

/** Stay code given to the guest (e.g. via the booking message), e.g. K7P2-M9QX. */
export const newStayCode = () => `${randomCode(4)}-${randomCode(4)}`;

/** Normalises user input: uppercase, strips spaces; keeps dashes canonical. */
export function normalizeCode(input: string): string {
  return input.toUpperCase().replace(/[\s ]/g, "").replace(/[–—]/g, "-");
}

/**
 * Stay codes are stored only as a SHA-256 hash: a database leak doesn't reveal
 * usable codes in clear text. Dashes are ignored so "K7P2M9QX" == "K7P2-M9QX".
 */
export function hashStayCode(code: string): string {
  return createHash("sha256").update(normalizeCode(code).replaceAll("-", "")).digest("hex");
}
