"use client";

import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useOptimistic, useTransition } from "react";
import { setCurrency } from "@/i18n/currency-actions";
import { CURRENCIES, isCurrency, type Currency } from "@/lib/currency";

/**
 * MAD / EUR / USD pill, same look as the FR/EN one. A transparent native <select> covers
 * the pill: the phone's own picker, keyboard support, and 16 px text so iOS doesn't zoom.
 */
export function CurrencySwitcher({ current }: { current: Currency }) {
  const t = useTranslations("currency");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(current);

  function choose(value: string) {
    if (!isCurrency(value) || value === shown) return;
    startTransition(async () => {
      setShown(value);
      await setCurrency(value);
      router.refresh();
    });
  }

  return (
    <div
      aria-busy={pending}
      className="relative flex h-11 shrink-0 items-center rounded-full bg-black/35 text-xs font-bold text-white backdrop-blur has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-white"
    >
      <span aria-hidden className="flex items-center gap-1 pr-2 pl-3" data-testid="currency-current">
        {shown}
        <ChevronDown className="size-3.5" />
      </span>
      <select
        aria-label={t("label")}
        title={t("note")}
        autoComplete="off"
        value={shown}
        onChange={(e) => choose(e.target.value)}
        className="absolute inset-0 size-full cursor-pointer appearance-none rounded-full text-base opacity-0"
      >
        {CURRENCIES.map((c) => (
          <option key={c} value={c}>
            {t(`option_${c}`)}
          </option>
        ))}
      </select>
    </div>
  );
}
