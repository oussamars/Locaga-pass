// Test stand-in for the "server-only" package. In Next.js the real package makes a
// client bundle fail if it imports server code; Vitest runs on the server anyway.
export {};
