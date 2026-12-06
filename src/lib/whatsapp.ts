/**
 * Builds a WhatsApp click-to-chat link (https://wa.me/<digits>?text=…).
 * No WhatsApp API involved: the guest's own app opens with a prefilled message.
 */
export function whatsappLink(phone: string, message?: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) {
    throw new Error("Invalid international phone number");
  }
  const query = message ? `?text=${encodeURIComponent(message)}` : "";
  return `https://wa.me/${digits}${query}`;
}

/**
 * Demo support number (owner's, provided for the MVP demo).
 * From M2 this moves to the database (`properties.support_whatsapp`), editable by admins.
 */
export const DEMO_SUPPORT_WHATSAPP = "+212665663351";
