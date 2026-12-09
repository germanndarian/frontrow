import { describe, expect, it } from "vitest";
import { buildCsp, buildSecurityHeaders } from "../security-headers";

const prod = { NODE_ENV: "production", NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co" };

describe("security headers", () => {
  it("starts from default-src 'none' with no supabase wildcard or vitals host", () => {
    const csp = buildCsp(prod);
    expect(csp).toContain("default-src 'none'");
    expect(csp).not.toContain("*.supabase.co");
    expect(csp).not.toContain("vitals.vercel-insights.com");
  });

  it("allows only the configured Supabase origin in connect-src", () => {
    const connect = buildCsp(prod).split("; ").find((d) => d.startsWith("connect-src"));
    expect(connect).toBe("connect-src 'self' https://abc.supabase.co wss://abc.supabase.co");
  });

  it("survives a missing or invalid Supabase URL", () => {
    for (const url of [undefined, "", "not a url"]) {
      const connect = buildCsp({ NEXT_PUBLIC_SUPABASE_URL: url })
        .split("; ")
        .find((d) => d.startsWith("connect-src"));
      expect(connect).toBe("connect-src 'self'");
    }
  });

  it("allows unsafe-eval only in development", () => {
    expect(buildCsp({ NODE_ENV: "development" })).toContain("'unsafe-eval'");
    expect(buildCsp(prod)).not.toContain("'unsafe-eval'");
  });

  it("drops upgrade-insecure-requests only under E2E", () => {
    expect(buildCsp(prod)).toContain("upgrade-insecure-requests");
    expect(buildCsp({ ...prod, E2E: "true" })).not.toContain("upgrade-insecure-requests");
  });

  it("sends HSTS without preload, and the cross-origin headers", () => {
    const h = Object.fromEntries(buildSecurityHeaders(prod).map((x) => [x.key, x.value]));
    expect(h["Strict-Transport-Security"]).toBe("max-age=63072000; includeSubDomains");
    expect(h["Cross-Origin-Opener-Policy"]).toBe("same-origin");
    expect(h["Cross-Origin-Resource-Policy"]).toBe("same-origin");
    expect(h["X-DNS-Prefetch-Control"]).toBe("off");
    const pp = h["Permissions-Policy"];
    for (const f of ["camera", "fullscreen", "autoplay", "hid", "midi", "idle-detection", "screen-wake-lock", "xr-spatial-tracking", "publickey-credentials-get", "picture-in-picture", "encrypted-media", "clipboard-read", "local-fonts", "window-management"]) {
      expect(pp).toContain(`${f}=()`);
    }
  });
});
