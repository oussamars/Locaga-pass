"use client";

/**
 * Last-resort boundary for errors in the root layout itself (it replaces the whole
 * document, so it renders its own <html>/<body> and uses only inline styles).
 */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="fr">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#faf8f4", color: "#0d2231" }}>
        <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 32, textAlign: "center" }}>
          <div>
            <h1 style={{ fontSize: 28 }}>LOCAGA</h1>
            <p>Un problème est survenu. / Something went wrong.</p>
            <button type="button" onClick={reset} style={{ marginTop: 16, padding: "12px 24px", borderRadius: 999, border: 0, background: "#083652", color: "#fff", fontWeight: 700 }}>
              Réessayer / Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
