import type { NextConfig } from "next";
import { legacyHostRedirects } from "./src/lib/redirects";
import { buildSecurityHeaders } from "./src/lib/security-headers";

/** Applied to every response, HTML and API alike. */
const securityHeaders = buildSecurityHeaders(process.env);

const nextConfig: NextConfig = {
  // The browser tests build with the demo dataset compiled in, which is a
  // different build from the one you deploy. Letting them write somewhere else
  // means running them never clobbers the `.next` you already have.
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  // Source maps stay off in production: they hand a reader the original
  // sources, and this is the default rather than something we rely on.
  productionBrowserSourceMaps: false,
  // The header Next sends by default names the framework and version, which
  // is free reconnaissance for anyone scanning for a known advisory.
  poweredByHeader: false,
  // Old address -> frontrow.dariangermann.com (production only, see redirects.ts).
  async redirects() {
    return legacyHostRedirects(process.env.VERCEL_ENV);
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
