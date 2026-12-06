import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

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

// Guest-portal translations: locale from cookie / Accept-Language (src/i18n/request.ts).
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
