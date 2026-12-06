import { MessageCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { LocagaLogo } from "@/components/brand/locaga-logo";
import { DEMO_SUPPORT_WHATSAPP, whatsappLink } from "@/lib/whatsapp";

/**
 * Shared 404 page. Unknown, draft and archived property links all land here with the
 * same message, so a draft property can't be told apart from a non-existent one.
 */
export default async function NotFound() {
  const t = await getTranslations("notFound");
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-5 bg-background p-8 text-center">
      <div className="text-primary">
        <LocagaLogo variant="full" />
      </div>
      <h1 className="font-display text-3xl">{t("title")}</h1>
      <p className="max-w-sm text-muted-foreground">{t("body")}</p>
      <a
        href={whatsappLink(DEMO_SUPPORT_WHATSAPP)}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-12 items-center gap-2 rounded-full bg-whatsapp px-5 font-bold text-white"
      >
        <MessageCircle className="size-5" aria-hidden /> {t("contact")}
      </a>
    </main>
  );
}
