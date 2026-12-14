import { expect, test } from "@playwright/test";
import { invitation } from "./accounts";

test("a preview leaves the token usable exactly once, explicit acceptance opens discovery", async ({
  page,
}) => {
  const token = invitation();
  await page.goto("/invite#" + token);
  await expect(page).toHaveURL("/invite");
  await expect(
    page.getByRole("button", { name: "Daveti kabul et" }),
  ).toBeVisible();
  await page.goto("/");
  await page.goto("/invite#" + token);
  await page.getByLabel("Görünen ad").fill("Aslı");
  await page.getByRole("button", { name: "Daveti kabul et" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("article")).toHaveCount(12);
  await page.goto("/invite#" + token);
  await page.getByLabel("Görünen ad").fill("Aslı");
  await page.getByRole("button", { name: "Daveti kabul et" }).click();
  await expect(page.getByText(/yeni bağlantı iste/)).toBeVisible();
});
