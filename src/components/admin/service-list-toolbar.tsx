"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { SelectField } from "@/components/admin/form-field";
import { Input } from "@/components/ui/input";
import { CATEGORY_HEADING } from "@/lib/categories";
import { ADMIN_CATEGORY_ORDER, MAX_QUERY_LENGTH, parseServiceFilters, serviceListHref, type ServiceFilters } from "@/lib/service-filters";

const TYPING_PAUSE_MS = 250;

/**
 * Search and filters of the service list. The URL is the source of truth and the server
 * does the filtering; `draft` is only what the person is typing, sent to the URL after a
 * short pause.
 */
export function ServiceListToolbar({ filters }: { filters: ServiceFilters }) {
  const router = useRouter();
  const [draft, setDraft] = useState(filters);
  const urlHref = serviceListHref(filters);
  const draftHref = serviceListHref(draft);

  // When the URL changes, either it's the answer to one of our own updates (keep what has
  // been typed since) or it came from outside (reset link, Back): then the fields follow it.
  const [seenHref, setSeenHref] = useState(urlHref);
  const [inFlight, setInFlight] = useState<string[]>([]);
  if (urlHref !== seenHref) {
    setSeenHref(urlHref);
    if (!inFlight.includes(urlHref)) {
      setDraft(filters);
      setInFlight([]);
    } else if (inFlight.at(-1) === urlHref) {
      setInFlight([]);
    }
  }

  useEffect(() => {
    if (draftHref === urlHref) return;
    const timer = window.setTimeout(() => {
      setInFlight((sent) => [...sent, draftHref]);
      router.replace(draftHref, { scroll: false });
    }, TYPING_PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [draftHref, urlHref, router]);

  return (
    <form
      role="search"
      aria-label="Services"
      action="/admin/services"
      onSubmit={(e) => e.preventDefault()}
      className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_13rem_10rem]"
    >
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-accent-ink" aria-hidden />
        <Input
          type="search"
          name="q"
          aria-label="Search by name or provider"
          placeholder="Search by name or provider"
          autoComplete="off"
          maxLength={MAX_QUERY_LENGTH}
          value={draft.q}
          onChange={(e) => setDraft({ ...draft, q: e.target.value })}
          className="h-10 bg-card pl-9"
        />
      </div>
      <SelectField
        name="category"
        aria-label="Category"
        value={draft.category ?? ""}
        onChange={(e) => setDraft({ ...draft, category: parseServiceFilters({ category: e.target.value }).category })}
      >
        <option value="">All categories</option>
        {ADMIN_CATEGORY_ORDER.map((category) => (
          <option key={category} value={category}>
            {CATEGORY_HEADING[category]}
          </option>
        ))}
      </SelectField>
      <SelectField
        name="status"
        aria-label="Status"
        value={draft.status ?? ""}
        onChange={(e) => setDraft({ ...draft, status: parseServiceFilters({ status: e.target.value }).status })}
      >
        <option value="">All statuses</option>
        <option value="published">Published</option>
        <option value="hidden">Hidden</option>
      </SelectField>
    </form>
  );
}
