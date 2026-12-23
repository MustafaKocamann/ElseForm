import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { invitation, signIn, loseFirstConfirmation } from "./accounts";
import type { AuthorCard, Page as CardPage, Preview } from "../lib/types";

const draftKey = "elseform.card-draft.v1";
const photo = "../backend/tests/fixtures/food.webp";
const title = "Limonlu nohut " + crypto.randomUUID();
const description = "Limon dilimleri kasenin kenarında.";
const send = (page: Page) =>
  page.getByRole("button", { name: "İncelemeye gönder" });
const picker = (page: Page) => page.getByLabel("Fotoğraf", { exact: true });
const field = (page: Page) => page.getByLabel("Başlık");
const snapshot = (page: Page) =>
  page.evaluate((key) => sessionStorage.getItem(key), draftKey);
const navigation = (page: Page, name: string) =>
  page.getByRole("navigation").getByRole("link", { name });

async function fillText(page: Page) {
  await page.goto("/cards/new");
  await page.getByLabel("Food", { exact: true }).check();
  await field(page).fill(title);
  await page.getByLabel("Neyi farklı yaptın?").fill("Limon ekledim.");
  await page.getByLabel("Neye ihtiyacın var?").fill("Nohut, limon");
  await page.getByLabel("Nasıl yaptın?").fill("Nohut ve limonu karıştırdım.");
  await page.getByLabel("Tahmini dakika").fill("12");
}
async function selectPhoto(page: Page) {
  await picker(page).setInputFiles(photo);
  await page.getByLabel("Hayır").check();
  await page.getByLabel("Fotoğraf açıklaması").fill(description);
}
async function confirm(page: Page) {
  await expect(
    page.getByRole("main").getByRole("link", { name: /Kartlarım/ }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "İncelemede" })).toBeFocused();
}

test.beforeEach(async ({ page }) => {
  await signIn(page);
});

test("pending card and photo stay private after a lost confirmation and replay", async ({
  page,
  browser,
  baseURL,
}) => {
  await fillText(page);
  await send(page).click();
  await expect(picker(page)).toBeFocused();
  await expect(picker(page)).toHaveAttribute("aria-invalid", "true");
  await expect(field(page)).toHaveValue(title);
  await picker(page).setInputFiles({
    name: "invalid.png",
    mimeType: "image/png",
    buffer: Buffer.from("invalid"),
  });
  await page.getByLabel("Evet").check();
  const rejected = page.waitForResponse("**/api/cards");
  await send(page).click();
  expect((await rejected).status()).toBe(422);
  await expect(picker(page)).toBeFocused();
  await expect(field(page)).toHaveValue(title);
  await selectPhoto(page);
  await loseFirstConfirmation(page);
  async function attempt(status: number): Promise<AuthorCard> {
    const pending = page.waitForResponse("**/api/cards");
    await send(page).click();
    const response = await pending;
    expect(response.status()).toBe(status);
    return response.json();
  }
  const card = await attempt(201);
  await expect(page.locator("main").getByRole("alert")).toContainText(
    /doğrulanamadı/,
  );
  await expect(field(page)).toHaveValue(title);
  expect(await attempt(200)).toEqual(card);
  await confirm(page);
  expect(card.status).toBe("pending");
  expect(await snapshot(page)).toBeNull();
  await page
    .getByRole("main")
    .getByRole("link", { name: /Kartlarım/ })
    .click();
  await expect(page).toHaveURL("/mine");
  await expect(page.getByText(title, { exact: true })).toHaveCount(1);
  await expect(page.getByRole("article")).toContainText("İncelemede");
  await expect(
    page.getByRole("main").getByRole("link", { name: title }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Kaydet/ })).toHaveCount(0);
  await expect(page.getByRole("img", { name: description })).toBeVisible();
  expect((await page.request.get(card.photo)).status()).toBe(200);
  const other = await browser.newPage({ baseURL });
  try {
    await signIn(other);
    await other.goto("/mine");
    await expect(other.getByText(title)).toHaveCount(0);
    expect((await other.request.get(card.photo)).status()).toBe(404);
    for (const viewer of [page, other]) {
      expect((await viewer.request.get("/api/cards/" + card.id)).status()).toBe(
        404,
      );
      let cursor: string | null = null;
      do {
        const feed = await viewer.request.get("/api/cards", {
          params: cursor ? { cursor } : {},
        });
        const data: CardPage<Preview> = await feed.json();
        expect(data.items.some((item) => item.id === card.id)).toBe(false);
        cursor = data.next_cursor;
      } while (cursor);
    }
  } finally {
    await other.close();
  }
});

for (const action of ["reload", "link"]) {
  test(
    "text survives " +
      action +
      " but photo and declaration must be selected again",
    async ({ page }) => {
      await fillText(page);
      await selectPhoto(page);
      if (action === "reload") {
        page.once("dialog", async (dialog) => {
          expect(dialog.type()).toBe("beforeunload");
          await dialog.accept();
        });
        await page.reload();
      } else {
        const link = navigation(page, "Kartlarım");
        await link.click();
        await page.getByText("Yazmaya devam et").click();
        await expect(link).toBeFocused();
        await expect(page.getByLabel("Fotoğraf açıklaması")).toHaveValue(
          description,
        );
        await link.click();
        await page.getByText("Fotoğrafı bırak ve çık").click();
        await expect(page).toHaveURL("/mine");
        await navigation(page, "Paylaş").click();
      }
      await expect(field(page)).toHaveValue(title);
      await expect(page.getByLabel("Food", { exact: true })).toBeChecked();
      await expect(page.getByLabel("Neyi farklı yaptın?")).toHaveValue(
        "Limon ekledim.",
      );
      await expect(page.getByLabel("Neye ihtiyacın var?")).toHaveValue(
        "Nohut, limon",
      );
      await expect(page.getByLabel("Nasıl yaptın?")).toHaveValue(
        "Nohut ve limonu karıştırdım.",
      );
      await expect(page.getByLabel("Tahmini dakika")).toHaveValue("12");
      await expect(page.getByRole("main")).toContainText(/Kartlarım/);
      await expect(page.getByLabel("Hayır")).toHaveCount(0);
      await expect(page.getByLabel("Fotoğraf açıklaması")).toHaveCount(0);
      await send(page).click();
      await expect(picker(page)).toBeFocused();
    },
  );
}

test("blocked storage keeps unsaved edits until the author confirms leaving", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "sessionStorage", {
      get() {
        throw new DOMException("blocked", "SecurityError");
      },
    });
  });
  await fillText(page);
  const link = navigation(page, "Kaydedilenler");
  await link.click();
  await expect(page.getByRole("dialog").getByRole("heading")).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(page.getByText("Yazmaya devam et")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(link).toBeFocused();
  await expect(field(page)).toHaveValue(title);
  await link.click();
  await page.getByText("Taslağı bırak ve çık").click();
  await expect(page).toHaveURL("/saved");
});

for (const action of ["success", "discard"]) {
  test(
    "failed storage writes and cleanup after " +
      action +
      " never restore across logins",
    async ({ page }) => {
      await fillText(page);
      const before = await snapshot(page);
      expect(before).toContain(title);
      await page.evaluate(() => {
        Storage.prototype.setItem = Storage.prototype.removeItem = () => {
          throw new DOMException("blocked", "QuotaExceededError");
        };
      });
      await field(page).fill("Kaydedilemeyen değişiklik");
      if (action === "success") {
        await selectPhoto(page);
        await send(page).click();
        await confirm(page);
      } else {
        await page.getByRole("button", { name: "Taslağı sil" }).click();
        await page.getByText("Taslağı bırak ve çık").click();
      }
      await expect(page.getByRole("main")).toContainText(/silinemedi/);
      expect(await snapshot(page)).toBe(before);
      await page.goto("/cards/new");
      await expect(field(page)).toHaveValue(title);
      await expect(page.getByRole("main")).toContainText(/Kartlarım/);
      await signIn(page);
      await page.reload();
      await expect(field(page)).toHaveValue("");
      await expect.poll(() => snapshot(page)).toBeNull();
    },
  );
}

async function preparePagination(page: Page) {
  const response = await page.request.get("/api/me/cards");
  const headers = {
    "X-CSRF-Token": response.headers()["x-csrf-token"],
    Origin: "http://127.0.0.1:3105",
  };
  const buffer = readFileSync(photo);
  for (let i = 0; i < 13; i++) {
    const created = await page.request.post("/api/cards", {
      headers,
      multipart: {
        category: "food",
        title: title + " " + i,
        difference: "Limon",
        steps: "Karıştır",
        photo_equivalent: "true",
        request_id: crypto.randomUUID(),
        photo: { name: "food.webp", mimeType: "image/webp", buffer },
      },
    });
    expect(created.status()).toBe(201);
  }
  await page.goto("/mine");
  await expect(page.getByText(title)).toHaveCount(12);
}

for (const operation of ["upload", "pagination"]) {
  test(
    "a pending " + operation + " cannot repopulate a replaced session",
    async ({ page }) => {
      const upload = operation === "upload";
      if (upload) {
        await fillText(page);
        await selectPhoto(page);
      } else await preparePagination(page);
      await page.evaluate(() => {
        const original = window.fetch;
        window.fetch = async (...args) => {
          const response = await original(...args);
          const signal = args[1]?.signal;
          if (signal && !signal.aborted)
            await new Promise((resolve) =>
              signal.addEventListener("abort", resolve, { once: true }),
            );
          return response;
        };
      });
      const pending = page.waitForResponse(
        upload ? "**/api/cards" : "**/api/me/cards?*",
      );
      const other = await page.context().newPage();
      try {
        await (
          upload
            ? send(page)
            : page.getByRole("button", { name: "Daha fazla göster" })
        ).click();
        expect((await pending).ok()).toBe(true);
        await other.goto("/invite#" + invitation());
        await other.getByLabel("Görünen ad").fill("Deniz");
        await other.getByRole("button", { name: "Daveti kabul et" }).click();
        await expect(other).toHaveURL("/");
        await expect(page).toHaveURL("/invite");
      } finally {
        await other.close();
      }
      expect(await snapshot(page)).toBeNull();
      await page.goto("/mine");
      await expect(page.getByText(title)).toHaveCount(0);
      await page.goto("/cards/new");
      await expect(field(page)).toHaveValue("");
      await expect(page.getByLabel("Fotoğraf açıklaması")).toHaveCount(0);
    },
  );
}

test("pagination with an old CSRF header expires before a delayed broadcast", async ({
  page,
}) => {
  await preparePagination(page);
  // The API helper changes cookies without sending a browser broadcast.
  await signIn(page);
  const pending = page.waitForResponse("**/api/me/cards?*");
  await page.getByRole("button", { name: "Daha fazla göster" }).click();
  const response = await pending;
  expect(response.request().headers()["x-csrf-token"]).toBeTruthy();
  expect(response.status()).toBe(401);
  await expect(page).toHaveURL("/invite");
  await expect(page.getByText(title)).toHaveCount(0);
});
