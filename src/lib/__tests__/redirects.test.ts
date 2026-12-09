import { describe, expect, it } from "vitest";
import { legacyHostRedirects } from "../redirects";

describe("legacyHostRedirects", () => {
  it("redirects to the new host in production, temporarily", () => {
    const [r] = legacyHostRedirects("production");
    expect(r.destination).toBe("https://frontrow.dariangermann.com/:path");
    expect(r.permanent).toBe(false);
    expect(r.missing).toEqual([{ type: "host", value: "frontrow.dariangermann.com" }]);
  });

  it("does nothing for preview, development or no env", () => {
    expect(legacyHostRedirects("preview")).toEqual([]);
    expect(legacyHostRedirects("development")).toEqual([]);
    expect(legacyHostRedirects(undefined)).toEqual([]);
  });

  it("matches / and pages but not /api", () => {
    const [r] = legacyHostRedirects("production");
    const inner = r.source.slice(r.source.indexOf("(") + 1, -1);
    const re = new RegExp(`^${inner}$`);
    for (const p of ["", "dashboard", "auth/confirm", "apiary", "settings/api"]) {
      expect(re.test(p)).toBe(true);
    }
    for (const p of ["api", "api/", "api/scores"]) expect(re.test(p)).toBe(false);
  });
});
