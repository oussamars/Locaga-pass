import { buildHealthReport } from "@/lib/health";

// Always evaluated at request time so the smoke test proves the server is alive.
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(buildHealthReport(process.env, new Date()), {
    headers: { "Cache-Control": "no-store" },
  });
}
