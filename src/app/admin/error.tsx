"use client";

import { RotateCw } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

/** Admin error boundary: keeps the shell (sidebar) and offers a retry. */
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[admin] page error", error.digest ?? "", error);
  }, [error]);

  return (
    <div className="mx-auto max-w-lg space-y-4 rounded-xl border bg-card p-8 text-center">
      <h1 className="font-display text-2xl">Something went wrong</h1>
      <p className="text-sm text-muted-foreground">
        This page couldn&apos;t load. Your data is safe — try again. If it persists, check the database status in Supabase.
        {error.digest && <span className="mt-2 block font-mono text-xs">Reference: {error.digest}</span>}
      </p>
      <Button onClick={reset}>
        <RotateCw aria-hidden /> Try again
      </Button>
    </div>
  );
}
