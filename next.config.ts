import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Standalone output for the production Docker image (see Dockerfile).
  output: "standalone",
  experimental: {
    // Large video uploads go directly to R2 with presigned PUT URLs,
    // the app server only ever proxies small files (chat attachments).
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
};

export default withNextIntl(nextConfig);
