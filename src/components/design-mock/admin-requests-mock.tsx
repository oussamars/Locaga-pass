/*
 * M1 STATIC MOCK — admin request inbox look & feel (English UI). Hardcoded demo rows.
 */
const rows = [
  { ref: "REQ-7K2P", service: "SUV — 3 days", category: "Car rental", property: "Océan · Marina", guest: "Demo Guest A", date: "12 Dec", status: "new" },
  { ref: "REQ-4Q9M", service: "Quad in the dunes ×2", category: "Activity", property: "Terrasse · Taghazout Bay", guest: "Demo Guest B", date: "11 Dec", status: "confirmed" },
  { ref: "REQ-2B7X", service: "Airport transfer", category: "Transfer", property: "Océan · Marina", guest: "Demo Guest C", date: "10 Dec", status: "completed", amount: "400.00 MAD" },
  { ref: "REQ-9D1F", service: "Late check-out", category: "Home service", property: "Studio · Talborjt", guest: "Demo Guest D", date: "9 Dec", status: "rejected" },
] as const;

const statusStyle: Record<string, string> = {
  new: "bg-sky-100 text-sky-900",
  confirmed: "bg-amber-100 text-amber-900",
  completed: "bg-emerald-100 text-emerald-900",
  rejected: "bg-zinc-200 text-zinc-800",
};

const kpis = [
  { label: "Guest visits (7d)", value: "128" },
  { label: "Requests (7d)", value: "14" },
  { label: "Completed sales (gross)", value: "6,850.00 MAD" },
  { label: "Commission receivable", value: "245.00 MAD" },
];

export function AdminRequestsMock() {
  return (
    <div className="min-h-dvh bg-bg p-6 font-sans text-ink">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-sm text-muted-foreground">LOCAGA Admin</p>
            <h1 className="font-display text-3xl">Overview</h1>
          </div>
          <span className="rounded-full border border-line px-3 py-1 text-xs text-muted-foreground">Demo data</span>
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {kpis.map((k) => (
            <div key={k.label} className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
              <p className="text-sm text-muted-foreground">{k.label}</p>
              <p className="mt-2 text-2xl font-semibold tabular-nums">{k.value}</p>
            </div>
          ))}
        </div>
        <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="font-semibold">Service requests</h2>
            <div className="flex gap-2 text-sm">
              {["All", "New", "Confirmed", "Completed"].map((f, i) => (
                <span key={f} className={`rounded-full px-3 py-1 ${i === 0 ? "bg-primary text-on-primary" : "bg-surface-2"}`}>{f}</span>
              ))}
            </div>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="text-muted-foreground">
              <tr className="border-b border-line">
                {["Ref", "Service", "Property", "Guest", "Date", "Status", "Final amount"].map((h) => (
                  <th key={h} className="px-4 py-2 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.ref} className="border-b border-line last:border-0">
                  <td className="px-4 py-3 font-mono">{r.ref}</td>
                  <td className="px-4 py-3"><span className="font-medium">{r.service}</span><span className="block text-xs text-muted-foreground">{r.category}</span></td>
                  <td className="px-4 py-3">{r.property}</td>
                  <td className="px-4 py-3">{r.guest}</td>
                  <td className="px-4 py-3">{r.date}</td>
                  <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${statusStyle[r.status]}`}>{r.status}</span></td>
                  <td className="px-4 py-3 tabular-nums">{"amount" in r ? r.amount : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
