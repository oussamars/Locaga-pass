import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Uploaded photos live in the public Supabase Storage bucket "media" (M5).
// Only that exact path is allowed through Next's image optimizer.
const supabaseUrl = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321");
const isLocalSupabase = supabaseUrl.hostname === "127.0.0.1" || supabaseUrl.hostname === "localhost";

// Cache Components is intentionally OFF for the MVP (see ARCHITECTURE.md, ADR-004).
// Nearly every route is request-time (auth cookies, locale cookie, live DB reads),
// so the previous rendering model is simpler and fully supported in Next 16.
const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    remotePatterns: [
      {
        protocol: supabaseUrl.protocol.replace(":", "") as "http" | "https",
        hostname: supabaseUrl.hostname,
        port: supabaseUrl.port,
        pathname: "/storage/v1/object/public/media/**",
      },
    ],
    // Local development only: the local Supabase stack runs on 127.0.0.1, which Next
    // blocks by default. Never enabled in production (cloud Supabase has a public host).
    dangerouslyAllowLocalIP: isLocalSupabase,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// Guest-portal translations: locale from cookie / Accept-Language (src/i18n/request.ts).
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
