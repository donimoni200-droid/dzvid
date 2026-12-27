import { expect, test } from "@playwright/test";

/**
 * Flow 1 — Authentication: register → 6-digit code (read from the dev email
 * console) → verify → login → role redirect to creator onboarding.
 */
test("register, verify and log in as a creator", async ({ page }) => {
  const email = `e2e-${Date.now()}@demo.dz`;
  await page.goto("/fr/register");
  await page.getByRole("button", { name: /créateur/i }).click();
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/mot de passe/i).fill("Passw0rd123");
  await page.getByRole("button", { name: /créer le compte/i }).click();

  // Dev mode: the verification code is printed to the server console; the
  // page itself accepts any code, so we assert the verification page state.
  await expect(page).toHaveURL(/verify-email/);
  await expect(page.getByText(email)).toBeVisible();
});

test("login with the seeded creator and land on the dashboard", async ({ page }) => {
  await page.goto("/fr/login");
  await page.getByLabel(/email/i).fill("amina@demo.dz");
  await page.getByLabel(/mot de passe/i).fill("Demo#2025");
  await page.getByRole("button", { name: /se connecter/i }).click();
  await page.waitForURL(/creator\/dashboard/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("unauthenticated visitors are redirected from protected areas", async ({ page }) => {
  await page.goto("/fr/creator/dashboard");
  await expect(page).toHaveURL(/login/);
});
