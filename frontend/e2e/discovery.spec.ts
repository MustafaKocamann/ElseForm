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
  const lastLink = cards.last().getByRole("link");
  const area = page.locator(".page-scroll");
  await lastLink.scrollIntoViewIfNeeded();
  const scroll = await area.evaluate((el) => el.scrollTop);
  await lastLink.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(lastLink).toBeFocused();
  await expect(area).toHaveJSProperty("scrollTop", scroll);
  await expect(more).toBeVisible();
  await expect(cards).toHaveCount(36);
  await page.route("**/api/cards", (route) => route.abort(), { times: 1 });
  await page
    .getByRole("button", { name: "Yenile" })
    .evaluate((el) => (el as HTMLButtonElement).click());
  await expect(page.getByRole("status")).toHaveText(
    "Yenilenemedi. Önceki kartları görüyorsun.",
  );
  await expect(area).toHaveJSProperty("scrollTop", scroll);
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

test("opening a link in a new tab gives the same full-page detail", async ({
  page,
}) => {
  await page.goto("/");
  const link = page.getByRole("article").first().getByRole("link");
  const title = await link.innerText();
  const tab = page.context().waitForEvent("page");
  await link.click({ modifiers: ["ControlOrMeta"] });
  const detail = await tab;
  await expect(
    detail.getByRole("heading", { level: 1, name: title }),
  ).toBeVisible();
  await expect(detail.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL("/");
});
