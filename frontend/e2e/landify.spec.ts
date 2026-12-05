import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { isRecord } from "../src/api/json";

const api = "http://127.0.0.1:5211/api";
const password = "LocalOnly9!test";

async function registerThroughUi(page: Page, email: string) {
  await page.goto("/register");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "My Sites" })).toBeVisible();
}

async function registerThroughApi(request: APIRequestContext, email: string) {
  const response = await request.post(api + "/auth/register", { data: { email, password } });
  expect(response.ok()).toBe(true);
  const data: unknown = await response.json();
  if (!isRecord(data) || typeof data.token !== "string") throw new Error("Registration did not return a token.");
  return { Authorization: `Bearer ${data.token}` };
}

async function checkAccessibility(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations).toEqual([]);
}

test("registers, signs in, edits a campaign with the keyboard, publishes it and signs out", async ({ page, browser }) => {
  const email = "campaign-flow@example.test";
  await registerThroughUi(page, email);
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { name: "My Sites" })).toBeVisible();

  await page.getByRole("button", { name: "New landing page" }).click();
  await page.getByLabel("Site name").fill("Browser campaign");
  await page.getByRole("button", { name: "Create site" }).click();
  await page.getByRole("link", { name: "Browser campaign" }).click();
  await expect(page.getByRole("heading", { name: "Canvas" })).toBeVisible();

  await page.getByRole("button", { name: "Add Hero section" }).press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Hero section was added" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Section settings" })).toBeFocused();
  await page.getByLabel("Heading", { exact: true }).fill("Browser-verified heading");
  await page.getByRole("button", { name: "Save changes" }).press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Hero section was saved" })).toBeVisible();

  await page.getByRole("button", { name: "Add Features" }).press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Features was added" })).toBeVisible();
  await page.getByRole("button", { name: "Move Features up, position 2" }).press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Features moved to position 1" })).toBeVisible();
  const drag = page.getByRole("button", { name: "Drag Features, position 1" });
  await drag.press("Space");
  await expect(page.getByText("Features, target position 1.", { exact: true })).toBeAttached();
  // dnd-kit attaches the arrow-key listener in a task after the drag-start announcement.
  await page.evaluate(() => new Promise<void>(resolve => window.setTimeout(resolve, 0)));
  await page.keyboard.press("ArrowDown");
  await expect(page.getByText("Features, target position 2.", { exact: true })).toBeAttached();
  await page.keyboard.press("Space");
  await expect(page.getByRole("status").filter({ hasText: "Features moved to position 2" })).toBeVisible();
  await page.getByRole("button", { name: "Move Features up, position 2" }).press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Features moved to position 1" })).toBeVisible();

  await page.reload();
  const canvas = page.getByRole("region", { name: "Canvas" });
  await expect(canvas.getByRole("heading", { level: 3 })).toHaveText(["Features", "Hero section"]);
  await page.getByRole("button", { name: "Edit Hero section, position 2" }).press("Enter");
  await expect(page.getByLabel("Heading", { exact: true })).toHaveValue("Browser-verified heading");
  await checkAccessibility(page);

  await page.getByRole("button", { name: "Publish", exact: true }).press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Site published" })).toBeVisible();
  const publicLink = await page.getByRole("link", { name: /View live/ }).getAttribute("href");
  if (!publicLink) throw new Error("Published site is missing its public link.");
  const visitor = await browser.newContext({ baseURL: "http://127.0.0.1:5274", reducedMotion: "reduce" });
  try {
    const publicPage = await visitor.newPage();
    await publicPage.goto(publicLink);
    await expect(publicPage.getByRole("heading", { level: 2 })).toHaveText(["Powerful Features", "Browser-verified heading"]);
    await checkAccessibility(publicPage);
  } finally {
    await visitor.close();
  }

  await page.getByRole("button", { name: "Delete section" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Delete section" }).click();
  await dialog.getByRole("button", { name: "Delete section" }).click();
  await expect(canvas.getByRole("heading", { level: 3 })).toHaveText(["Features"]);

  const editorUrl = page.url();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto(editorUrl);
  await expect(page).toHaveURL(/\/login$/);
});

test("rejects a wrong password and denies another account access to an unpublished editor", async ({ page, request }) => {
  const owner = await registerThroughApi(request, "private-owner@example.test");
  const response = await request.post(api + "/sites", { headers: owner, data: { name: "Private browser fixture" } });
  expect(response.status()).toBe(201);
  const site: unknown = await response.json();
  if (!isRecord(site) || typeof site.id !== "string") throw new Error("Missing fixture site id.");
  await registerThroughApi(request, "private-outsider@example.test");

  await page.goto("/login");
  await page.getByLabel("Email address").fill("private-outsider@example.test");
  await page.getByLabel("Password", { exact: true }).fill("Wrong9!password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("alert")).toContainText("Check your email address and password");

  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { name: "My Sites" })).toBeVisible();
  const denied = page.waitForResponse(reply => reply.url() === api + "/sites/" + site.id && reply.status() === 404);
  await page.goto(`/sites/${site.id}/editor`);
  await denied;
  await expect(page.getByRole("alert")).toContainText("The site could not be loaded");
  await expect(page.getByRole("button", { name: "Publish" })).toHaveCount(0);
});

test("marketing, registration and login expose accessible page structure", async ({ page }) => {
  for (const [path, title] of [
    ["/", /Launch better landing pages/],
    ["/register", /Create your Landify account/],
    ["/login", /Welcome back to Landify/],
  ] as const) {
    const response = await page.goto(path);
    expect(response?.headers()["content-security-policy"]).toContain("script-src 'self'");
    expect(response?.headers()["x-content-type-options"]).toBe("nosniff");
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await checkAccessibility(page);
  }
});

test("purges legacy credentials and returns to login when the server revokes the browser session", async ({ page, request }) => {
  await page.addInitScript(() => localStorage.setItem("landify_token", "obsolete-local-token"));
  await registerThroughUi(page, "revoked-browser@example.test");
  expect(await page.evaluate(() => localStorage.getItem("landify_token"))).toBeNull();
  const token = await page.evaluate(() => sessionStorage.getItem("landify_token"));
  expect(token).toBeTruthy();

  const revoked = await request.post(api + "/auth/logout", { headers: { Authorization: `Bearer ${token}` } });
  expect(revoked.status()).toBe(204);
  await page.reload();
  await expect(page).toHaveURL(/\/login$/);
  expect(await page.evaluate(() => sessionStorage.getItem("landify_token"))).toBeNull();
});
