import { expect, test, type Page } from "@playwright/test";
import { signIn, invitation } from "./accounts";

const title = "Limonlu nohut salatası";
const lost = "İçerik artık erişilebilir değil";
const draft = "Gönderilmemiş deneme";
async function loseAccess(page: Page, source: "feed" | "saved" | "direct") {
  await signIn(page);
  await page.goto("/");
  const link = page.getByRole("link", { name: title });
  const next = await page
    .getByRole("article")
    .nth(1)
    .getByRole("link")
    .innerText();
  if (source === "saved") {
    await page.getByRole("article").first().getByRole("button").click();
    await expect(page.getByRole("status")).toHaveText("Kaydedildi");
    await page.goto("/saved");
  }
  const href = await link.getAttribute("href");
  if (source === "direct") await page.goto(href!);
  else await link.click();
  const view =
    source === "direct" ? page.getByRole("main") : page.getByRole("dialog");
  await view.getByRole("button", { name: "Denedim" }).click();
  const note = view.getByLabel("Kısa not");
  await note.fill(draft);
  const history = await view.getByRole("listitem").first().innerText();
  const photo = await view.locator("img").getAttribute("src");
  if (source === "saved") {
    await page.route("**/api/me/bookmarks/*", (route) =>
      route.fulfill({ status: 404 }),
    );
    await view.getByRole("button", { name: /kayıttan çıkar/ }).click();
  } else if (source === "feed") {
    await page.route("**/api/cards/*/trials?*", (route) =>
      route.fulfill({ status: 404 }),
    );
    await view.getByText("Daha fazla deneme göster").click();
  } else {
    await view.getByRole("radio").first().check();
    await page.route("**/api/cards/*/trials", (route) =>
      route.fulfill({ status: 404 }),
    );
    await view.getByText("Sonucu paylaş").click();
  }
  await expect(view.getByText(lost)).toBeVisible();
  await expect(page.getByText(title)).toHaveCount(0);
  await expect(page.locator('img[src="' + photo + '"]')).toHaveCount(0);
  await expect(view.getByRole("listitem")).toHaveCount(0);
  await expect(view).not.toContainText(history);
  await expect(view.getByText("Sonucu paylaş")).toHaveCount(0);
  await expect(note).toHaveValue(draft);
  await expect(note).toHaveAttribute("readonly", "");
  await note.selectText();
  return next;
}

for (const source of ["feed", "saved"] as const) {
  test(
    source + " removal retains draft through cancelled back and restores focus",
    async ({ page }) => {
      const next = await loseAccess(page, source);
      await page.goBack();
      await page.getByText("Nota dön").click();
      await expect(page.getByLabel("Kısa not")).toHaveValue(draft);
      await page.getByRole("button", { name: "Kapat" }).click();
      await page.getByText("Notu bırak ve çık").click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.getByText(title)).toHaveCount(0);
      await expect(
        source === "saved"
          ? page.getByRole("heading", { name: "Kaydedilenler" })
          : page.getByRole("link", { name: next }),
      ).toBeFocused();
    },
  );
}
test("direct page guards the note until confirmed departure", async ({
  page,
}) => {
  await loseAccess(page, "direct");
  for (const leave of [false, true]) {
    const prompt = page.waitForEvent("dialog");
    const click = page.getByText("Keşfe dön").click({ noWaitAfter: true });
    const dialog = await prompt;
    expect(dialog.type()).toBe("beforeunload");
    if (leave) await dialog.accept();
    else await dialog.dismiss();
    await click;
    if (!leave) await expect(page.getByLabel("Kısa not")).toHaveValue(draft);
  }
  await expect(page).toHaveURL("/");
  await expect(page.getByLabel("Kısa not")).toHaveCount(0);
});
test("changing accounts discards a protected note without a leave prompt", async ({
  page,
}) => {
  await loseAccess(page, "feed");
  const other = await page.context().newPage();
  await other.goto("/invite#" + invitation());
  await other.getByLabel("Görünen ad").fill("Deniz");
  await other.getByRole("button", { name: "Daveti kabul et" }).click();
  await expect(other).toHaveURL("/");
  await expect(page).toHaveURL("/invite");
  await expect(page.getByLabel("Kısa not")).toHaveCount(0);
});
