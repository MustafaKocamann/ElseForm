import { signIn } from "./accounts";
import { expect, test } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await signIn(page);
});
test("the owner is labelled and only explicit action loads older trials", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Limonlu nohut salatası" }).click();
  await expect(page.getByText("Kart sahibi")).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveCount(5);
  await page.getByRole("button", { name: "Daha fazla deneme göster" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(6);
});
test("back and cancel protect an unsent note and restore focus", async ({
  page,
}) => {
  await page.goto("/");
  const link = page.getByRole("link", {
    name: "Kablo uçlarına renkli mandallar",
  });
  await link.click();
  await page.getByRole("button", { name: "Denedim" }).click();
  const note = page.getByLabel("Kısa not");
  await note.fill("Mandallar büyük geldi.");
  await page.goBack();
  await expect(
    page.getByText("Notun paylaşılmadı. Çıkarsan silinecek."),
  ).toBeVisible();
  await page.getByText("Yazmaya devam et").click();
  await expect(note).toHaveValue("Mandallar büyük geldi.");
  await expect(note).toBeFocused();
  await page.getByText("Vazgeç").click();
  await page.getByText("Notu bırak ve çık").click();
  await expect(page.getByRole("button", { name: "Denedim" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(link).toBeFocused();
});
