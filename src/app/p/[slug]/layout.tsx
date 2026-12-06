import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { loadProperty } from "./data";

export async function generateMetadata({ params }: LayoutProps<"/p/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const property = await loadProperty(slug);
  return {
    title: property ? `${property.name} · LOCAGA` : "LOCAGA",
    robots: { index: false, follow: false }, // guest pages are private links, keep them out of search engines
    referrer: "same-origin", // don't leak the property URL to external sites
  };
}

/** Guest portal shell: resolves the published property (404 otherwise) and sets the language. */
export default async function GuestLayout({ children, params }: LayoutProps<"/p/[slug]">) {
  const { slug } = await params;
  const [property, locale] = await Promise.all([loadProperty(slug), getLocale()]);
  if (!property) notFound();

  return (
    <NextIntlClientProvider>
      <div lang={locale} className="flex-1 bg-background">
        {children}
      </div>
    </NextIntlClientProvider>
  );
}
