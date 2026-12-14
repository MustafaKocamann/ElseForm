import { expect, test } from "@playwright/test";
test("save does not open or reorder a card and removing it leaves an empty private list", async ({
  page,
}) => {
  await page.goto("/");
  const cards = page.getByRole("article");
  await expect(cards).toHaveCount(12);
  const order = await cards.getByRole("link").allTextContents();
  await cards
    .first()
    .getByRole("button", { name: /Kaydet —/ })
    .click();
  await expect(
    cards.first().getByRole("button", { name: /Kaydedildi,/ }),
  ).toBeVisible();
  await expect(cards.getByRole("link")).toHaveText(order);
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "Kaydedilenler" }).click();
  await expect(page.getByText("Yalnızca sen görebilirsin.")).toBeVisible();
  await cards.first().getByRole("link", { name: order[0] }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /kayıttan çıkar/ }).click();
  await expect(dialog.getByRole("button", { name: /Kaydet —/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText("Henüz kart kaydetmedin")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Kaydedilenler" }),
  ).toBeFocused();
});
