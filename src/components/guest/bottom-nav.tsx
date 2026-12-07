import { BookOpen, ClipboardList, ConciergeBell, House, MessageCircle } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

export type GuestTab = "home" | "guide" | "services" | "requests";

/** App-like bottom navigation for the guest portal. "Help" opens WhatsApp. */
export async function BottomNav({ slug, active, whatsappHref }: { slug: string; active: GuestTab; whatsappHref: string }) {
  const t = await getTranslations("nav");
  const tabs = [
    { key: "home", label: t("home"), icon: House, href: `/p/${slug}` },
    { key: "guide", label: t("guide"), icon: BookOpen, href: `/p/${slug}/guide` },
    { key: "services", label: t("services"), icon: ConciergeBell, href: `/p/${slug}/services` },
    // "My requests": follow every request sent from this phone (activities stay one tap
    // away through the home page and the Services category filters).
    { key: "requests", label: t("requests"), icon: ClipboardList, href: `/p/${slug}/requests` },
  ] as const;

  return (
    <nav aria-label={t("label")} className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className="grid grid-cols-5">
        {tabs.map(({ key, label, icon: Icon, href }) => {
          const isActive = key === active;
          return (
            <li key={key}>
              <Link
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-0.5 text-[0.7rem] font-semibold ${isActive ? "text-primary" : "text-muted-foreground"}`}
              >
                <span className="grid size-8 place-items-center">
                  <Icon className="size-5" aria-hidden strokeWidth={isActive ? 2.4 : 1.8} />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
        <li>
          <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="flex min-h-16 flex-col items-center justify-center gap-0.5 text-[0.7rem] font-semibold text-whatsapp">
            <span className="grid size-8 place-items-center rounded-full bg-whatsapp text-white">
              <MessageCircle className="size-4" aria-hidden />
            </span>
            {t("help")}
          </a>
        </li>
      </ul>
    </nav>
  );
}
