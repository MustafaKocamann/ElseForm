import { signIn } from "./accounts";
import { expect, test } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await signIn(page);
});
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
  await expect(page.getByRole("status")).toHaveText("Kaydedildi");
  await expect(cards.getByRole("link")).toHaveText(order);
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "Kaydedilenler" }).click();
  await expect(page.getByText("Yalnızca sen görebilirsin.")).toBeVisible();
  await cards.first().getByRole("link", { name: order[0] }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /kayıttan çıkar/ }).click();
  await expect(dialog.getByRole("button", { name: /Kaydet —/ })).toBeVisible();
  await expect(dialog.getByRole("status")).toHaveText("Kayıttan çıkarıldı");
  await page.keyboard.press("Escape");
  await expect(page.getByText("Henüz kart kaydetmedin")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Kaydedilenler" }),
  ).toBeFocused();
});

for (const width of [390, 1440]) {
  test(
    "discover, save, reopen and report two trials at " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/");
      const title =
        width === 390 ? "Naneli bezelye salatası" : "Dereotlu patates salatası";
      const note = "Ekşi oldu. " + crypto.randomUUID();
      await page.getByRole("link", { name: title }).click();
      const dialog = page.getByRole("dialog", { name: title });
      await dialog.getByRole("button", { name: /Kaydet —/ }).click();
      await expect(
        dialog.getByRole("status").filter({ hasText: "Kaydedildi" }),
      ).toBeVisible();
      await dialog.getByRole("button", { name: "Kapat" }).click();
      await page.getByRole("link", { name: "Kaydedilenler" }).click();
      await page.getByRole("link", { name: title }).click();
      await dialog.getByRole("button", { name: "Denedim" }).click();
      await expect(
        dialog.getByLabel("Beğendim", { exact: true }),
      ).toBeFocused();
      await dialog.getByLabel("Beğenmedim", { exact: true }).check();
      await dialog.getByLabel("Kısa not").fill(note);
      await dialog.getByRole("button", { name: "Sonucu paylaş" }).click();
      await expect(dialog.getByRole("status")).toHaveText("Denemen paylaşıldı");
      const rows = dialog.getByRole("listitem");
      await expect(rows.first()).toContainText(note);
      const repeat = dialog.getByRole("button", { name: "Tekrar denedim" });
      await expect(repeat).toBeFocused();
      await repeat.click();
      await expect(dialog.getByLabel("Kısa not")).toHaveValue("");
      await expect(dialog.getByRole("radio", { checked: true })).toHaveCount(0);
      await dialog.getByLabel("Kararsızım").check();
      await dialog.getByLabel("Kısa not").fill("Bu kez limon az geldi.");
      await dialog.getByRole("button", { name: "Sonucu paylaş" }).click();
      await expect(rows.first()).toContainText("Bu kez limon az geldi.");
      await expect(rows.nth(1)).toContainText(note);
      await page.reload();
      await expect(page.getByRole("listitem").first()).toContainText(
        "Bu kez limon az geldi.",
      );
      await expect(page.getByText(note)).toHaveCount(1);
    },
  );
}
