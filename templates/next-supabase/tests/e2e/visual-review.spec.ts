import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) => {
    const hostname = new URL(route.request().url()).hostname;
    if (["127.0.0.1", "localhost", "[::1]"].includes(hostname)) return route.continue();
    return route.abort("blockedbyclient");
  });
});

test("landing page stays legible and accessible at phone and desktop widths", async ({ page }, testInfo) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /make room for meaningful work/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /open your workspace/i })).toHaveAttribute("href", "/login");
  await page.screenshot({ path: testInfo.outputPath(`landing-${testInfo.project.name}.png`), fullPage: true });
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations, JSON.stringify(results.violations.map(({ id, impact, help }) => ({ id, impact, help })))).toEqual([]);
  const layout = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const visual = document.querySelector(".hero-visual");
    const visualBounds = visual?.getBoundingClientRect();
    const visualChildren = visual && visualBounds ? [...visual.querySelectorAll("*")].flatMap((element) => {
      const rect = element.getBoundingClientRect();
      return rect.right > visualBounds.right + 1 || rect.left < visualBounds.left - 1 || element.scrollWidth > element.clientWidth + 1
        ? [{ tag: element.tagName, className: typeof element.className === "string" ? element.className : "", left: Math.round(rect.left), right: Math.round(rect.right), width: Math.round(rect.width), scrollWidth: element.scrollWidth, clientWidth: element.clientWidth }]
        : [];
    }).slice(0, 8) : [];
    const offenders = [document.documentElement, document.body, ...document.body.querySelectorAll("*")].flatMap((element) => {
      const rect = element.getBoundingClientRect();
      return rect.right > width + 1 || rect.left < -1 || element.scrollWidth > element.clientWidth + 1
        ? [{ tag: element.tagName, className: typeof element.className === "string" ? element.className : "", left: Math.round(rect.left), right: Math.round(rect.right), width: Math.round(rect.width), scrollWidth: element.scrollWidth, clientWidth: element.clientWidth, overflowX: getComputedStyle(element).overflowX }]
        : [];
    }).slice(0, 8);
    return { width, scrollWidth: document.documentElement.scrollWidth, offenders, visualChildren };
  });
  expect(layout.scrollWidth > layout.width, JSON.stringify(layout)).toBe(false);
});

test("login form exposes labels, keyboard focus, and no automated accessibility violations", async ({ page }, testInfo) => {
  await page.goto("/login");
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByLabel("Password")).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath(`login-${testInfo.project.name}.png`), fullPage: true });
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations, JSON.stringify(results.violations.map(({ id, impact, help }) => ({ id, impact, help })))).toEqual([]);
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).toHaveAttribute("href", "/");
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).toHaveAttribute("id", "email");
});

test("dashboard fails closed with clear setup guidance when Supabase is not configured", async ({ page }) => {
  test.skip(Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY));
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login\?error=configuration$/);
  await expect(page.locator(".form-error")).toContainText("Connect a Supabase project to enable sign in");
  await expect(page.getByRole("button", { name: /sign in/i })).toBeDisabled();
});
