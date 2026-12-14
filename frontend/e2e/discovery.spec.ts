import { signIn } from "./accounts";
import { expect, test } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await signIn(page);
});
test("loads two more pages on scroll and focuses the last card after manual load", async ({
  page,
}) => {
  await page.goto("/");
  const cards = page.getByRole("article");
  await expect(cards).toHaveCount(12);
  for (const count of [24, 36]) {
    await page
      .locator(".page-scroll")
      .evaluate((node) => (node.scrollTop = node.scrollHeight));
    await expect(cards).toHaveCount(count);
  }
  const more = page.getByRole("button", { name: "Daha fazla göster" });
  await more.scrollIntoViewIfNeeded();
  await expect(cards).toHaveCount(36);
  await more.click();
  await expect(cards).toHaveCount(37);
  await expect(cards.last().getByRole("link")).toBeFocused();
  await expect(more).toHaveCount(0);
  await page.getByRole("button", { name: "Yenile" }).click();
  await expect(cards).toHaveCount(12);
  await expect(page.locator(".page-scroll")).toHaveJSProperty("scrollTop", 0);
});

test("history restores the filtered list, scroll and trigger while reload opens a full page", async ({
  page,
}) => {
  await page.goto("/?category=food");
  await expect(page.getByLabel("Food", { exact: true })).toBeChecked();
  const link = page.getByRole("article").nth(7).getByRole("link");
  await link.scrollIntoViewIfNeeded();
  const area = page.locator(".page-scroll");
  const y = await area.evaluate((n) => n.scrollTop);
  const href = await link.getAttribute("href");
  const title = await link.innerText();
  await link.click();
  await expect(page).toHaveURL(href!);
  const dialog = page.getByRole("dialog", { name: title });
  await expect(dialog.getByRole("heading", { name: title })).toBeFocused();
  await page.goBack();
  await expect(dialog).toHaveCount(0);
  await expect(link).toBeFocused();
  await expect(area).toHaveJSProperty("scrollTop", y);
  await expect(page).toHaveURL("/?category=food");
  await link.click();
  await expect(dialog).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: title, level: 1 }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Keşfe dön" })).toHaveAttribute(
    "href",
    "/",
  );
});
