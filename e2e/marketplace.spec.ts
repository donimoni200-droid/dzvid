import { expect, test } from "@playwright/test";

/**
 * Flow 2 — Marketplaces: browse open briefs, open one, check the apply form.
 */
test("browse briefs as a creator and open the apply form", async ({ page }) => {
  await page.goto("/fr/login");
  await page.getByLabel(/email/i).fill("amina@demo.dz");
  await page.getByLabel(/mot de passe/i).fill("Demo#2025");
  await page.getByRole("button", { name: /se connecter/i }).click();
  await page.waitForURL(/creator\/dashboard/);

  await page.goto("/fr/creator/briefs");
  const firstBrief = page.locator("a[href*='/creator/briefs/']").first();
  await expect(firstBrief).toBeVisible();
  await firstBrief.click();
  await expect(page.getByRole("button", { name: /envoyer la candidature/i })).toBeVisible();
});

test("public programs page lists open programs", async ({ page }) => {
  await page.goto("/fr/programs");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // Seeded demo programs (Yasmine Beauty / DzTech) are listed.
  await expect(page.locator("a[href*='/programs/']").first()).toBeVisible();
});

/**
 * Flow 3 — Performance layer: a joined creator has a promo code on their
 * program page and the leaderboard ranks confirmed sales.
 */
test("creator sees their promo code and the leaderboard ranks sales", async ({ page }) => {
  await page.goto("/fr/login");
  await page.getByLabel(/email/i).fill("amina@demo.dz");
  await page.getByLabel(/mot de passe/i).fill("Demo#2025");
  await page.getByRole("button", { name: /se connecter/i }).click();
  await page.waitForURL(/creator\/dashboard/);

  await page.goto("/fr/creator/programs");
  await expect(page.getByText(/AMN74K/)).toBeVisible();

  await page.goto("/fr/leaderboard");
  await expect(page.getByRole("list").or(page.locator("ol")).first()).toBeVisible();
  await expect(page.getByText(/أمينة|Amina/i).first()).toBeVisible();
});
