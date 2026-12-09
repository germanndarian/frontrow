import { test, expect, type Page } from "@playwright/test";
import { dashboardAsGuest, openSettings } from "./helpers";

/* The security policy must not break the app: no Content-Security-Policy
   violation on the surfaces a person actually visits. Violations show up as
   `securitypolicyviolation` events (collected in-page) and as console errors. */

async function watch(page: Page) {
  const seen: string[] = [];
  page.on("console", (m) => {
    if (/content security policy|violates the following/i.test(m.text())) seen.push(m.text());
  });
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => {
      console.error(`Content Security Policy violation: ${e.violatedDirective} ${e.blockedURI}`);
    });
  });
  return seen;
}

test.describe("content security policy", () => {
  test("no violations on the homepage, login, dashboard or settings", async ({ page }) => {
    const seen = await watch(page);

    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Front row seat");

    await page.goto("/login");
    await expect(page.getByRole("button", { name: "Continue as guest" })).toBeVisible();

    await dashboardAsGuest(page);
    await page.waitForLoadState("networkidle");

    await openSettings(page);
    await page.waitForLoadState("networkidle");

    expect(seen).toEqual([]);
  });

  test("the response carries the strict policy", async ({ request }) => {
    const res = await request.get("/");
    const csp = res.headers()["content-security-policy"];
    expect(csp).toContain("default-src 'none'");
    expect(res.headers()["cross-origin-opener-policy"]).toBe("same-origin");
  });
});
