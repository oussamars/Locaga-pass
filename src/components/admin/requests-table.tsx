import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requestTimeLabel } from "@/lib/appointment";
import { formatMad } from "@/lib/money";
import type { RequestStatus } from "@/lib/request-status";
import { StatusBadge } from "./status-badge";
import { categoryLabel } from "@/lib/categories";

export type RequestRow = {
  id: string;
  reference: string;
  status: RequestStatus;
  guestName: string;
  startDate: string;
  endDate: string | null;
  participants: number | null;
  preferredTime: string | null;
  transferDirection: string | null;
  flightNumber: string | null;
  flightTime: string | null;
  estimatedAmountMinor: number | null;
  finalAmountMinor: number | null;
  createdAt: Date;
  serviceTitle: { fr: string; en: string };
  serviceCategory: string;
  propertyName: string;
};


const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const createdFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Casablanca" });
const fmtDate = (iso: string) => dateFmt.format(new Date(`${iso}T12:00:00Z`));

export function RequestsTable({ rows, emptyMessage }: { rows: RequestRow[]; emptyMessage: string }) {
  if (rows.length === 0) {
    return <p className="rounded-2xl border border-dashed border-input bg-card p-8 text-center text-sm text-muted-foreground">{emptyMessage}</p>;
  }
  return (
    <div className="admin-card overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Ref</TableHead>
            <TableHead>Service</TableHead>
            <TableHead>Property</TableHead>
            <TableHead>Guest</TableHead>
            <TableHead>Date(s)</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Amount</TableHead>
            <TableHead>Received</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => {
            const amount = r.finalAmountMinor ?? r.estimatedAmountMinor;
            const time = requestTimeLabel(r);
            return (
              <TableRow key={r.id} className="relative">
                <TableCell>
                  {/* Stretched link: the whole row is clickable, still one link per row for screen readers. */}
                  <Link href={`/admin/requests/${r.id}`} className="rounded-md bg-secondary px-2 py-1 font-mono text-xs font-medium text-primary after:absolute after:inset-0 hover:underline">
                    {r.reference}
                  </Link>
                </TableCell>
                <TableCell>
                  <span className="font-medium">{r.serviceTitle.en || r.serviceTitle.fr}</span>
                  <span className="block text-xs text-muted-foreground">{categoryLabel(r.serviceCategory)}</span>
                </TableCell>
                <TableCell className="max-w-60 truncate">{r.propertyName}</TableCell>
                <TableCell>{r.guestName}</TableCell>
                <TableCell className="whitespace-nowrap">
                  {fmtDate(r.startDate)}
                  {r.endDate && ` → ${fmtDate(r.endDate)}`}
                  {r.participants !== null && <span className="text-muted-foreground"> · {r.participants} pax</span>}
                  {time && (
                    <span className="block text-xs text-muted-foreground" data-testid="request-time">
                      {time}
                    </span>
                  )}
                </TableCell>
                <TableCell>
                  <StatusBadge status={r.status} />
                </TableCell>
                <TableCell className="text-right whitespace-nowrap tabular-nums">
                  {amount === null ? "—" : formatMad(amount, { cents: false })}
                  {r.finalAmountMinor === null && amount !== null && <span className="block text-[0.7rem] text-muted-foreground">estimate</span>}
                </TableCell>
                <TableCell className="text-xs whitespace-nowrap text-muted-foreground">{createdFmt.format(r.createdAt)}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
