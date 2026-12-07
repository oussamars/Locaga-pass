"use client";

import { MessageCircle, RotateCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { DEMO_SUPPORT_WHATSAPP, whatsappLink } from "@/lib/whatsapp";

/**
 * Guest error boundary: a friendly, translated message with a retry, instead of a raw
 * crash. The technical error is logged to the console only (never shown to guests).
 */
export default function GuestError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("errorPage");
  useEffect(() => {
    console.error("[guest] page error", error.digest ?? "", error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 bg-bg p-8 text-center text-ink">
      <h1 className="font-display text-3xl">{t("title")}</h1>
      <p className="text-muted-foreground">{t("body")}</p>
      <button type="button" onClick={reset} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 font-bold text-on-primary">
        <RotateCw className="size-4" aria-hidden /> {t("retry")}
      </button>
      <a href={whatsappLink(DEMO_SUPPORT_WHATSAPP)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-whatsapp px-6 font-bold text-white">
        <MessageCircle className="size-4" aria-hidden /> {t("contact")}
      </a>
    </main>
  );
}
