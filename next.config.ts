import type { NextConfig } from "next";

// Cache Components is intentionally OFF for the MVP (see ARCHITECTURE.md, ADR-004).
// Nearly every route is request-time (auth cookies, locale cookie, live DB reads),
// so the previous rendering model is simpler and fully supported in Next 16.
const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
