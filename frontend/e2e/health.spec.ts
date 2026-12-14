import { expect, test } from "@playwright/test";

test("the page reaches PostgreSQL through the same-origin API", async ({
  page,
  baseURL,
}) => {
  const health = page.waitForResponse(new URL("/api/health", baseURL).href);
  await page.goto("/");

  const response = await health;
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
  await expect(page.getByRole("status")).toHaveText("Bağlantı hazır.");
});

test("an unavailable API is reported to the user", async ({ page }) => {
  await page.route("**/api/health", (route) => route.fulfill({ status: 503 }));
  await page.goto("/");

  await expect(page.getByRole("status")).toHaveText("Bağlantı kurulamadı.");
});
