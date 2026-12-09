/**
 * Sends web visitors from the old address to frontrow.dariangermann.com.
 *
 * Only production builds on Vercel get it (VERCEL_ENV is set there at build
 * time), so previews, local dev and the e2e build keep serving themselves.
 * `/api/*` is left alone so older iPhone builds that still call the old
 * address keep working. Temporary (307) for now; make it permanent once the
 * new address has run for a while.
 */
export const NEW_HOST = "frontrow.dariangermann.com";

export function legacyHostRedirects(vercelEnv: string | undefined) {
  if (vercelEnv !== "production") return [];
  return [
    {
      // Every path except /api and /api/...; "/" matches with an empty path.
      source: "/:path((?!api(?:/|$)).*)",
      missing: [{ type: "host" as const, value: NEW_HOST }],
      destination: `https://${NEW_HOST}/:path`,
      permanent: false,
    },
  ];
}
