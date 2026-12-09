/**
 * The security headers sent on every response (HTML and API), built in one
 * place so next.config.ts stays short and a unit test can pin the policy.
 *
 * The CSP starts from `default-src 'none'` and spells out every directive the
 * app needs, so a new kind of load is blocked until someone adds it on purpose.
 * Third-party exceptions, and only these:
 *   - a.espncdn.com (and *.espncdn.com): team logos and player headshots
 *   - the one Supabase project in NEXT_PUBLIC_SUPABASE_URL: auth and the
 *     follows/settings rows, over https and wss. No wildcard on supabase.co.
 *
 * `script-src 'unsafe-inline'`: Next's inline RSC payload scripts need it
 * unless every page is rendered per request with a nonce, and we don't use
 * per-request nonces. `style-src 'unsafe-inline'`: React style attributes and
 * Motion's inline animation styles need it. The rest of the policy still
 * blocks framing, plugins, a rewritten base href, forms posted elsewhere and
 * scripts from any other origin.
 *
 * This file has no imports, so next.config.ts can load it directly.
 */

export interface HeaderEnv {
  NODE_ENV?: string;
  E2E?: string;
  NEXT_PUBLIC_SUPABASE_URL?: string;
}

/** The https and wss forms of the Supabase origin; empty if unset or invalid. */
function supabaseOrigins(raw: string | undefined): string[] {
  if (!raw) return [];
  try {
    const { host } = new URL(raw);
    return host ? [`https://${host}`, `wss://${host}`] : [];
  } catch {
    return [];
  }
}

export function buildCsp(env: HeaderEnv): string {
  return [
    "default-src 'none'",
    // React needs eval in development for its error overlay; production doesn't.
    `script-src 'self' 'unsafe-inline'${env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://a.espncdn.com https://*.espncdn.com",
    "font-src 'self' data:",
    ["connect-src 'self'", ...supabaseOrigins(env.NEXT_PUBLIC_SUPABASE_URL)].join(" "),
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "media-src 'none'",
    /* Everything we serve is https in production, so this costs nothing there and
       closes a mixed-content hole if anything ever isn't.

       It is dropped for the browser-test build, which is the same production
       build served over plain http on localhost. Chromium treats 127.0.0.1 as a
       trustworthy origin and exempts it; WebKit does not, and upgrades every
       script and font to https://127.0.0.1, where there is no TLS listener. The
       result is a page whose assets all fail, React never hydrates, and every
       route sits on its splash forever. Nothing is weakened on Vercel by this —
       `E2E` is set by `npm run e2e:build` and by nothing else. */
    ...(env.E2E === "true" ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export function buildSecurityHeaders(env: HeaderEnv): { key: string; value: string }[] {
  return [
    { key: "Content-Security-Policy", value: buildCsp(env) },
    // Belt and braces with frame-ancestors, for anything that predates CSP.
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    // Deny every powerful feature the app doesn't use. Sign-in uses redirects,
    // not popups, passkeys or media, so nothing else is needed.
    {
      key: "Permissions-Policy",
      value: [
        "accelerometer",
        "autoplay",
        "bluetooth",
        "browsing-topics",
        "camera",
        "display-capture",
        "geolocation",
        "gyroscope",
        "magnetometer",
        "microphone",
        "payment",
        "serial",
        "usb",
        "clipboard-read",
        "encrypted-media",
        "fullscreen",
        "hid",
        "idle-detection",
        "local-fonts",
        "midi",
        "picture-in-picture",
        "publickey-credentials-get",
        "screen-wake-lock",
        "window-management",
        "xr-spatial-tracking",
      ]
        .map((f) => `${f}=()`)
        .join(", "),
    },
    // Served on frontrow.dariangermann.com. includeSubDomains only reaches
    // *.frontrow.dariangermann.com, not the parent domain. No `preload`: the
    // preload list takes registered domains only, and this is a subdomain.
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
    { key: "X-DNS-Prefetch-Control", value: "off" },
  ];
}
