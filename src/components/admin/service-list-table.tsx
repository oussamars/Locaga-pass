import { Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { PublishSwitch } from "@/components/admin/publish-switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CATEGORY_LABEL } from "@/lib/categories";
import { formatMad, formatPercent } from "@/lib/money";
import type { listServicesForAdmin } from "@/server/catalog";

type Row = Awaited<ReturnType<typeof listServicesForAdmin>>[number];

const UNIT: Record<Row["priceUnit"], string> = { per_day: " / day", per_person: " / person", per_trip: " / trip", flat: "", on_request: "" };

/** Price, discount and margin in one line: "280 MAD / day · −15 % · 100 % margin". */
function PriceLine({ service: s }: { service: Row }) {
  const onRequest = s.priceFromMinor === null || s.priceUnit === "on_request";
  return (
    <>
      <span className="text-[0.8125rem] font-medium">{s.priceFromMinor === null || onRequest ? "On request" : `${formatMad(s.priceFromMinor, { cents: false })}${UNIT[s.priceUnit]}`}</span>
      <span className="text-xs text-muted-foreground">
        {s.discountBps > 0 && !onRequest && (
          <>
            {" · "}
            <span className="font-semibold text-warning" data-testid="admin-service-discount">
              −{formatPercent(s.discountBps)}
              <span className="sr-only"> LOCAGA discount</span>
            </span>
          </>
        )}
        {" · "}
        <span data-testid="admin-service-margin">{s.marginBps === null ? "margin not set" : `${formatPercent(s.marginBps)} margin`}</span>
      </span>
    </>
  );
}

/**
 * All services in one compact table. When its container is narrow (phones, small laptops
 * next to the sidebar) each row becomes a small grid instead of scrolling sideways. The
 * explicit table roles keep the table semantics, which browsers drop with `display: grid`.
 */
export function ServiceListTable({ services }: { services: Row[] }) {
  return (
    <div className="@container admin-card overflow-hidden">
      <Table role="table" aria-label="Services" className="@max-4xl:block">
        <TableHeader role="rowgroup" className="@max-4xl:sr-only">
          <TableRow role="row">
            {["Photo", "Service", "Category", "Provider", "Price from", "Status"].map((label) => (
              <TableHead key={label} role="columnheader" className="h-9 px-3 first:pl-4">
                {label === "Photo" ? <span className="sr-only">{label}</span> : label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody role="rowgroup" className="@max-4xl:block">
          {services.map((s) => {
            const title = s.title.en || s.title.fr;
            return (
              <TableRow
                key={s.id}
                role="row"
                className="relative @max-4xl:grid @max-4xl:grid-cols-[2.5rem_auto_minmax(0,1fr)_auto] @max-4xl:gap-x-3 @max-4xl:gap-y-0.5 @max-4xl:px-4 @max-4xl:py-2.5"
              >
                <TableCell role="cell" className="w-14 py-1 pr-0 pl-4 @max-4xl:row-span-3 @max-4xl:w-auto @max-4xl:p-0">
                  <div className="relative size-10 overflow-hidden rounded-md bg-secondary">{s.image && <Image src={s.image} alt="" fill sizes="40px" className="object-cover" />}</div>
                </TableCell>
                <TableCell role="cell" className="px-3 py-1 whitespace-normal @max-4xl:col-span-2 @max-4xl:self-center @max-4xl:p-0">
                  <Link href={`/admin/services/${s.id}`} className="mr-2 font-medium after:absolute after:inset-0 hover:underline">
                    {title}
                  </Link>
                  {s.featured && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap text-accent-ink">
                      <Star className="size-3 fill-current" aria-hidden /> Featured
                    </span>
                  )}
                </TableCell>
                <TableCell role="cell" className="px-3 py-1 text-xs whitespace-normal text-muted-foreground @max-4xl:col-start-2 @max-4xl:row-start-3 @max-4xl:p-0 @max-4xl:whitespace-nowrap">
                  {CATEGORY_LABEL[s.category]}
                </TableCell>
                <TableCell role="cell" className="px-3 py-1 text-xs whitespace-normal text-muted-foreground @max-4xl:col-span-2 @max-4xl:col-start-3 @max-4xl:row-start-3 @max-4xl:p-0">
                  {s.provider ?? "—"}
                </TableCell>
                <TableCell role="cell" className="px-3 py-1 tabular-nums @max-4xl:col-span-3 @max-4xl:col-start-2 @max-4xl:row-start-2 @max-4xl:p-0 @max-4xl:whitespace-normal">
                  <PriceLine service={s} />
                </TableCell>
                <TableCell role="cell" className="w-32 px-3 py-1 @max-4xl:col-start-4 @max-4xl:row-start-1 @max-4xl:w-auto @max-4xl:p-0">
                  <PublishSwitch serviceId={s.id} title={title} published={s.status === "published"} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
