import { test, expect } from "@playwright/test";

/* The marketing homepage — the one surface a signed-out stranger sees. */

test.describe("homepage", () => {
  test("leads with the pitch and the leagues it covers", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1 })).toContainText("Front row seat");
    // Soccer was deliberately dropped; the covered leagues are the five here.
    await expect(page.getByText(/NFL/).first()).toBeVisible();
    await expect(page.locator("body")).not.toContainText(/Premier League|EPL/i);
  });

  test("both calls to action reach the right side of the login page", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Get started free" }).first().click();
    await page.waitForURL(/\/login/);
    // "Get started" means sign-up, which the login page opens on via ?mode=signup.
    await expect(page.getByRole("button", { name: "Create account" }).first()).toBeVisible();

    await page.goto("/");
    await page.getByRole("link", { name: "Log in", exact: true }).click();
    await page.waitForURL(/\/login/);
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  });

  test("never offers a way into the dashboard", async ({ page }) => {
    await page.goto("/");
    // Deliberate: the nav link was removed so the homepage can't hand a shared
    // screen to someone else's account (see CLAUDE.md).
    const nav = page.locator("header").first();
    await expect(nav.getByRole("link", { name: /dashboard/i })).toHaveCount(0);
  });

  test("renders with no console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/", { waitUntil: "networkidle" });
    expect(errors).toEqual([]);
  });

  test("shows no page scrollbar and still scrolls by wheel and by key", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    // Headless Chromium hides bars anyway, so the style is what to assert.
    await expect(page.locator("html")).toHaveCSS("scrollbar-width", "none");

    const scrollY = () => page.evaluate(() => window.scrollY);
    await page.mouse.wheel(0, 600);
    await expect.poll(scrollY).toBeGreaterThan(0);
    await page.keyboard.press("Home");
    await expect.poll(scrollY).toBe(0);
    await page.keyboard.press("PageDown");
    await expect.poll(scrollY).toBeGreaterThan(0);
  });

  test("counts the stats up without moving what sits beside them", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });

    // Layout offsets, not bounding boxes: the cells slide in while they count.
    const { shapes, values } = await page.locator(".statband").evaluate(
      (band) =>
        new Promise<{ shapes: string[]; values: string[] }>((resolve) => {
          const counts = [...band.querySelectorAll<HTMLElement>(".count")];
          const read = () =>
            counts
              .map((c) => `${c.offsetWidth}:${(c.nextElementSibling as HTMLElement).offsetLeft}`)
              .join(" ");
          const shapes = new Set([read()]);
          const values: string[] = [];
          new MutationObserver((_, observer) => {
            shapes.add(read());
            values.push(...counts.map((c) => c.textContent ?? ""));
            if (counts.every((c) => c.textContent === c.dataset.final)) {
              observer.disconnect();
              // A figure wider than the final one must not push anything either.
              for (const c of counts) c.firstElementChild!.textContent = "8888";
              shapes.add(read());
              resolve({ shapes: [...shapes], values });
            }
          }).observe(band, { subtree: true, childList: true, characterData: true });
          band.scrollIntoView();
        }),
    );

    // Proof that it counted. Not "starts at 0": a slow first frame is already past it.
    const third = values.filter((_, i) => i % 3 === 2).map(Number);
    expect(Math.min(...third)).toBeLessThan(100);
    expect(shapes).toHaveLength(1);
  });
});
