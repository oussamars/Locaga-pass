import QRCode from "qrcode";

/**
 * QR helpers for printed welcome cards.
 * - Property QR → the guest page URL (stable: built from NEXT_PUBLIC_APP_URL + immutable slug).
 * - Wi-Fi QR → the standard "WIFI:" payload that iOS and Android cameras understand,
 *   so guests can join the network without internet and without typing.
 */

export function guestPageUrl(appUrl: string, publicSlug: string): string {
  return `${appUrl.replace(/\/+$/, "")}/p/${publicSlug}`;
}

/** Escapes the characters that are special in the WIFI: format: \ ; , : " */
export function escapeWifiValue(value: string): string {
  return value.replace(/([\\;,:"])/g, "\\$1");
}

export function wifiPayload(ssid: string, password: string): string {
  return `WIFI:T:WPA;S:${escapeWifiValue(ssid)};P:${escapeWifiValue(password)};;`;
}

const OPTIONS = { errorCorrectionLevel: "M" as const, margin: 1 };

/** Inline SVG markup (crisp at any print size). Navy on white for reliable scanning. */
export function qrSvg(text: string): Promise<string> {
  return QRCode.toString(text, { ...OPTIONS, type: "svg", color: { dark: "#083652", light: "#ffffff" } });
}

/** High-resolution PNG for download (1024 px). */
export function qrPng(text: string): Promise<Buffer> {
  return QRCode.toBuffer(text, { ...OPTIONS, type: "png", width: 1024, color: { dark: "#083652", light: "#ffffff" } });
}
