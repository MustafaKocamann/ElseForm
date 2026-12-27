import { signIn, loseFirstConfirmation } from "./accounts";
import { expect, test } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await signIn(page);
});
for (const photo of [false, true]) {
  test(
    "replays a lost " + (photo ? "multipart" : "JSON") + " submission once",
    async ({ page }) => {
      await page.goto("/");
      const link = page
        .getByRole("article")
        .nth(photo ? 6 : 7)
        .getByRole("link");
      const href = await link.getAttribute("href");
      await page.goto(href!);
      await page
        .getByRole("button", { name: /Denedim|Tekrar denedim/ })
        .click();
      await page.getByRole("radio").first().check();
      const note = "Başka bir deneme " + crypto.randomUUID();
      if (photo) {
        const image = await page
          .locator("main img")
          .first()
          .getAttribute("src");
        const data = await page.request.get(image!);
        expect(data.ok()).toBe(true);
        await page.getByLabel("Fotoğraf", { exact: true }).setInputFiles({
          name: "test.webp",
          mimeType: "image/webp",
          buffer: await data.body(),
        });
        const prompt = page.waitForEvent("dialog");
        const click = page.getByText("Keşfe dön").click({ noWaitAfter: true });
        const dialog = await prompt;
        expect(dialog.type()).toBe("beforeunload");
        await dialog.dismiss();
        await click;
        await page.getByLabel("Hayır").check();
        await page.getByLabel("Fotoğraf açıklaması").fill("Kenarı kıvrık");
      }
      await page.getByLabel("Kısa not").fill(note);
      await loseFirstConfirmation(page);
      const send = page.getByRole("button", { name: "Sonucu paylaş" });
      async function attempt(): Promise<number> {
        const pending = page.waitForResponse(
          "**/api/cards/*/trials" + (photo ? "/with-photo" : ""),
        );
        await send.click();
        const response = await pending;
        expect(response.status()).toBe(200);
        expect(response.request().headers()["content-type"]).toContain(
          photo ? "multipart/form-data" : "application/json",
        );
        return (await response.json()).id;
      }
      const first = await attempt();
      await expect(page.locator("main").getByRole("alert")).toContainText(
        "Paylaşım sonucu doğrulanamadı",
      );
      await page.getByLabel("Kısa not").fill(note + " ");
      expect(await attempt()).toBe(first);
      expect(first).toBeGreaterThan(0);
      await expect(
        page.getByRole("button", { name: "Tekrar denedim" }),
      ).toBeFocused();
      const rows = page.getByRole("listitem");
      await expect(rows.first()).toContainText(note);
      await expect(rows.filter({ hasText: note })).toHaveCount(1);
      if (photo)
        await expect(rows.first().getByAltText("Kenarı kıvrık")).toBeVisible();
      await page.reload();
      await expect(rows.filter({ hasText: note })).toHaveCount(1);
    },
  );
}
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
