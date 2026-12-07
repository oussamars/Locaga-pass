"use client";

import { Loader2, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { findMyRequest, type FindRequestState } from "@/app/p/[slug]/requests/actions";

const initialState: FindRequestState = { status: "idle", value: "" };

/** Add a request to this phone's list by typing its reference. */
export function FindRequestForm({ slug }: { slug: string }) {
  const t = useTranslations("myRequests");
  const [state, formAction, pending] = useActionState(findMyRequest.bind(null, slug), initialState);
  const error = state.status === "idle" ? null : t(`find_${state.status}`);

  return (
    <form action={formAction} className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
      <h2 className="font-bold">{t("findTitle")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t("findHint")}</p>
      <label htmlFor="reference" className="mt-4 block text-sm font-semibold">
        {t("findLabel")}
      </label>
      <div className="mt-1.5 flex gap-2">
        <input
          id="reference"
          name="reference"
          defaultValue={state.value}
          placeholder="REQ-7K2P9X"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          required
          maxLength={40}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "reference-error" : undefined}
          className="block min-h-12 w-full min-w-0 rounded-2xl border border-line bg-surface px-4 font-mono text-base text-ink uppercase placeholder:text-muted-foreground placeholder:normal-case focus:border-primary focus:outline-2 focus:outline-primary/20 aria-invalid:border-destructive"
        />
        <button type="submit" disabled={pending} className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full bg-primary px-5 font-bold text-on-primary hover:bg-primary-hover disabled:opacity-70">
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Search className="size-4" aria-hidden />}
          {t("findSubmit")}
        </button>
      </div>
      {error && (
        <p id="reference-error" role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}
