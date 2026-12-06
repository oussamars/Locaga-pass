import Link from "next/link";
import { themes } from "./themes";

// M1 design review index — temporary route, removed once a direction is approved.
export default function DesignIndex() {
  return (
    <main className="mx-auto max-w-md space-y-6 p-6 font-sans">
      <h1 className="text-2xl font-semibold">LOCAGA Pass — design options</h1>
      <p className="text-muted-foreground">Open each option on your phone. Same layout, different palette and typography.</p>
      <ul className="space-y-3">
        {Object.entries(themes).map(([name, t]) => (
          <li key={name} className="rounded-2xl border border-line p-4">
            <p className="font-semibold">{t.label}</p>
            <p className="text-sm text-muted-foreground">{t.description}</p>
            <p className="mt-3 flex gap-4 text-sm font-semibold text-primary">
              <Link href={`/design/${name}`} className="underline underline-offset-4">Guest (mobile)</Link>
              <Link href={`/design/${name}/service`} className="underline underline-offset-4">Service + request</Link>
              <Link href={`/design/${name}/admin`} className="underline underline-offset-4">Admin (desktop)</Link>
            </p>
          </li>
        ))}
      </ul>
    </main>
  );
}
