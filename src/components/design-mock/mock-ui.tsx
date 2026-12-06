import { BookOpen, Compass, ConciergeBell, House, MessageCircle, ShieldCheck } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { DEMO_SUPPORT_WHATSAPP, whatsappLink } from "@/lib/whatsapp";

/* Shared building blocks for the M1 guest mocks. */

export function SectionHeader({
  eyebrow,
  title,
  id,
  action,
}: {
  eyebrow?: string;
  title: string;
  id: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4 px-1">
      <div>
        {eyebrow && (
          <p className="text-[0.7rem] font-bold tracking-[0.18em] text-accent-ink uppercase">{eyebrow}</p>
        )}
        <h2 id={id} className="font-display mt-1 text-[1.9rem] leading-[1.05]">
          {title}
        </h2>
      </div>
      {action}
    </div>
  );
}

/** Friction-reducing line placed next to every request CTA (landing-page "risk reversal"). */
export function Reassurance({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <ShieldCheck className="size-3.5 shrink-0 text-accent-ink" aria-hidden />
      {children}
    </p>
  );
}

const tabs = [
  { key: "home", label: "Accueil", icon: House },
  { key: "guide", label: "Guide", icon: BookOpen },
  { key: "explore", label: "Expériences", icon: Compass },
  { key: "services", label: "Services", icon: ConciergeBell },
] as const;

/** App-like bottom navigation. "Aide" opens WhatsApp (LOCAGA's main support channel). */
export function BottomNav({ active, theme }: { active: (typeof tabs)[number]["key"]; theme: string }) {
  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <ul className="grid grid-cols-5">
        {tabs.map(({ key, label, icon: Icon }) => {
          const isActive = key === active;
          return (
            <li key={key}>
              <Link
                href={key === "home" ? `/design/${theme}` : "#"}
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
          <a
            href={whatsappLink(DEMO_SUPPORT_WHATSAPP, "Bonjour LOCAGA, je séjourne à l'Appartement Océan · Marina et j'ai une question.")}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-16 flex-col items-center justify-center gap-0.5 text-[0.7rem] font-semibold text-whatsapp"
          >
            <span className="grid size-8 place-items-center rounded-full bg-whatsapp text-white">
              <MessageCircle className="size-4" aria-hidden />
            </span>
            Aide
          </a>
        </li>
      </ul>
    </nav>
  );
}

export function Price({ amount, unit, from = true }: { amount: string; unit?: string; from?: boolean }) {
  return (
    <span className="whitespace-nowrap">
      {from && <span className="text-[0.8em] opacity-80">dès </span>}
      <span className="font-bold">{amount}</span>
      {unit && <span className="text-[0.8em] opacity-80"> {unit}</span>}
    </span>
  );
}
