import { expect, test, type Page } from "@playwright/test";
import { invitation, signIn } from "./accounts";

const title = "Zeytinli erişte salatası";
const views = "**/api/me/pilot/views/*";

test.beforeEach(async ({ page }) => {
  await signIn(page, invitation("pilot-member"));
});

/** Collects every opening the browser sends, including failed ones. */
function openings(page: Page) {
  const sent: string[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith("/api/me/pilot/"))
      sent.push(request.method() + " " + pathname);
  });
  return sent;
}

/** Asks the server whether the next opening would still count. */
async function counts(page: Page, id: string) {
  const response = await page.request.get("/api/cards/" + id);
  expect(response.status()).toBe(200);
  const detail: { count_view: boolean } = await response.json();
  return detail.count_view;
}

async function find(page: Page) {
  await page.goto("/");
  const link = page.getByRole("link", { name: title });
  const id = (await link.getAttribute("href"))!.split("/").at(-1)!;
  return { link, id };
}

test("the list records nothing and only the first opening is stored", async ({
  page,
}) => {
  const sent = openings(page);
  const { link, id } = await find(page);
  const cards = page.getByRole("article");
  await expect(cards).toHaveCount(12);
  await page
    .locator(".page-scroll")
    .evaluate((node) => (node.scrollTop = node.scrollHeight));
  await expect(cards).toHaveCount(24);
  expect(sent).toEqual([]);
  expect(await counts(page, id)).toBe(true);

  const stored = page.waitForResponse(views);
  await link.click();
  const response = await stored;
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ is_viewed: true });
  expect(await counts(page, id)).toBe(false);

  const dialog = page.getByRole("dialog", { name: title });
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await link.click();
  await expect(dialog.getByRole("heading", { name: "Fikir" })).toBeVisible();
  // The reload shows the same card as a full page, which is another opening.
  await page.reload();
  await page.getByRole("button", { name: "Denedim" }).click();
  await expect(page.getByRole("radio").first()).toBeFocused();
  expect(sent).toEqual(["PUT /api/me/pilot/views/" + id]);
});

test("a hidden tab records the opening only after it becomes visible", async ({
  page,
}) => {
  const sent = openings(page);
  const { id } = await find(page);
  await page.addInitScript(() => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "hidden",
    });
  });
  await page.goto("/cards/" + id);
  // A working button proves that the page is past hydration.
  await page.getByRole("button", { name: "Denedim" }).click();
  await expect(page.getByRole("radio").first()).toBeFocused();
  expect(sent).toEqual([]);
  expect(await counts(page, id)).toBe(true);

  const stored = page.waitForResponse(views);
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect((await stored).status()).toBe(200);
  expect(await counts(page, id)).toBe(false);
  expect(sent).toEqual(["PUT /api/me/pilot/views/" + id]);
});

for (const { failure, attempts } of [
  { failure: "fails", attempts: 2 },
  { failure: "never answers", attempts: 1 },
])
  test(
    "a card is read and a trial is shared while the opening " + failure,
    async ({ page }) => {
      const sent = openings(page);
      const { link, id } = await find(page);
      await page.route(views, async (route) => {
        // Without an answer the request stays open until the page closes.
        if (failure === "fails") await route.abort();
      });
      await link.click();
      await expect.poll(() => sent.length).toBe(attempts);
      const dialog = page.getByRole("dialog", { name: title });
      await expect(
        dialog.getByRole("heading", { name: "Fikir" }),
      ).toBeVisible();
      const note = "Zeytin tuzlu geldi. " + crypto.randomUUID();
      await dialog.getByRole("button", { name: "Denedim" }).click();
      await dialog.getByLabel("Beğendim", { exact: true }).check();
      await dialog.getByLabel("Kısa not").fill(note);
      await dialog.getByRole("button", { name: "Sonucu paylaş" }).click();
      await expect(dialog.getByRole("status")).toHaveText("Denemen paylaşıldı");
      await expect(
        dialog.getByRole("listitem").filter({ hasText: note }),
      ).toHaveCount(1);
      await expect(dialog.getByRole("alert")).toHaveCount(0);
      expect(sent).toEqual(
        Array(attempts).fill("PUT /api/me/pilot/views/" + id),
      );
      // The trial does not fill in the missing opening.
      expect(await counts(page, id)).toBe(true);
    },
  );
