import { expect, test } from "@playwright/test";
import { invitation, signIn } from "./accounts";
test("the server embeds the first page and a new session sees only its own saves", async ({
  page,
}) => {
  const first = await signIn(page);
  const calls: string[] = [];
  page.on("request", (req) => {
    if (req.resourceType() === "fetch" && req.url().includes("/api/"))
      calls.push(req.url());
  });
  const html = await page.goto("/");
  expect(await html!.text()).toContain("Limonlu nohut salatası");
  expect(html!.headers()["cache-control"]).toContain("no-store");
  const card = page.getByRole("article").first();
  await expect(card).toBeVisible();
  const saved = page.waitForResponse((res) => res.request().method() === "PUT");
  await card.getByRole("button").click();
  expect((await saved).ok()).toBeTruthy();
  expect(calls).toHaveLength(1);
  const href = await card.getByRole("link").getAttribute("href");
  await page.context().clearCookies();
  await signIn(page, invitation(first));
  await page.goto("/saved");
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page.getByRole("article").getByRole("link")).toHaveAttribute(
    "href",
    href!,
  );
  await signIn(page);
  await page.goto("/saved");
  await expect(page.getByText("Henüz kart kaydetmedin")).toBeVisible();
  const photo = await page.request.get("/demo/food.webp");
  expect(photo.status()).toBe(404);
});

test("retry after a lost response persists once on the same card in a new session", async ({
  page,
}) => {
  const user = await signIn(page);
  await page.goto("/");
  const source = page.getByRole("link", {
    name: "Kablo uçlarına renkli mandallar",
  });
  const href = await source.getAttribute("href");
  const other = await page
    .getByRole("link", { name: "Limonlu nohut salatası" })
    .getAttribute("href");
  await source.click();
  await page.getByRole("button", { name: "Denedim" }).click();
  await page.getByLabel("İşe yaramadı", { exact: true }).check();
  const note = "Mandallar büyük geldi. " + crypto.randomUUID();
  await page.getByLabel("Kısa not").fill(note);
  const send = page.getByRole("button", { name: "Sonucu paylaş" });
  const keys: string[] = [];
  await page.route("**/api/cards/*/trials", async (route) => {
    keys.push(route.request().postDataJSON().request_id);
    const response = await route.fetch();
    expect(response.ok()).toBeTruthy();
    if (keys.length === 1) await route.abort();
    else await route.fulfill({ response });
  });
  await send.click();
  await expect(page.getByRole("alert")).toContainText(
    "Paylaşım sonucu doğrulanamadı",
  );
  await expect(page.getByLabel("Kısa not")).toHaveValue(note);
  await send.click();
  await expect(page.getByRole("listitem").first()).toContainText(note);
  expect(keys).toHaveLength(2);
  expect(keys[1]).toEqual(keys[0]);
  await page.context().clearCookies();
  await signIn(page, invitation(user));
  await page.goto(href!);
  await expect(page.getByText(note)).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "Tekrar denedim" }),
  ).toBeVisible();
  await page.goto(other!);
  await expect(
    page.getByRole("heading", { name: "Limonlu nohut salatası" }),
  ).toBeVisible();
  await expect(page.getByText(note)).toHaveCount(0);
});

test("accepting another invitation clears a private list in the first tab", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/");
  await page.getByRole("article").first().getByRole("button").click();
  await expect(page.getByRole("status")).toHaveText("Kaydedildi");
  await page.goto("/saved");
  await expect(page.getByRole("article")).toHaveCount(1);
  const second = await page.context().newPage();
  await second.goto("/invite#" + invitation());
  await second.getByLabel("Görünen ad").fill("Deniz");
  await second.getByRole("button", { name: "Daveti kabul et" }).click();
  await expect(second).toHaveURL("/");
  await expect(page).toHaveURL("/invite");
  await expect(page.getByRole("article")).toHaveCount(0);
  await second.goto("/saved");
  await expect(second.getByText("Henüz kart kaydetmedin")).toBeVisible();
});

test("switching tabs to a new account clears the draft even with a pending response", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/");
  const card = page.getByRole("article").first();
  const href = await card.getByRole("link").getAttribute("href");
  await card.getByRole("button").click();
  await expect(page.getByRole("status")).toHaveText("Kaydedildi");
  await page.goto("/saved");
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.goto(href!);
  await page.getByRole("button", { name: "Denedim" }).click();
  const note = "Gönderilmemiş not " + crypto.randomUUID();
  await page.getByLabel("Kısa not").fill(note);
  const pending = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  await page.route("**/api/cards/*/trials?*", async (route) => {
    const response = await route.fetch();
    expect(response.status()).toBe(200);
    pending.resolve();
    await release.promise;
    await route.fulfill({ response });
  });
  await page.getByText("Daha fazla deneme göster").click();
  await pending.promise;
  const second = await page.context().newPage();
  try {
    await second.goto("/invite#" + invitation());
    await second.getByLabel("Görünen ad").fill("Deniz");
    await second.getByRole("button", { name: "Daveti kabul et" }).click();
    await expect(second).toHaveURL("/");
    await expect(page).toHaveURL("/invite");
  } finally {
    release.resolve();
    await page.unrouteAll({ behavior: "wait" });
  }
  await expect(page.getByLabel("Kısa not")).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL("/saved");
  await expect(page.getByText("Henüz kart kaydetmedin")).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(0);
  await second.goto(href!);
  await expect(second.getByRole("button", { name: /^Kaydet —/ })).toBeVisible();
  await second.getByRole("button", { name: "Denedim" }).click();
  await expect(second.getByLabel("Kısa not")).toHaveValue("");
  await expect(second.getByText(note)).toHaveCount(0);
});

const draftKey = "elseform.card-draft.v1";

test("a server redirect removes an expired login's snapshot after a confirmed 401", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/saved");
  await page.evaluate(
    (key) => sessionStorage.setItem(key, "old login"),
    draftKey,
  );
  await page.context().clearCookies();
  const expired = page.waitForResponse("**/api/me/cards");
  await page.goto("/saved");
  await expect(page).toHaveURL("/invite");
  expect((await expired).status()).toBe(401);
  await expect
    .poll(() => page.evaluate((key) => sessionStorage.getItem(key), draftKey))
    .toBeNull();
});

test("a failed invitation preserves text until acceptance even on re-login to the same account", async ({
  page,
}) => {
  const account = await signIn(page);
  await page.goto("/saved");
  await page.evaluate(
    (key) => sessionStorage.setItem(key, "previous"),
    draftKey,
  );
  const checked = page.waitForResponse("**/api/me/cards");
  await page.goto("/invite#" + invitation("expired"));
  expect((await checked).status()).toBe(200);
  await page.getByLabel("Görünen ad").fill("Aslı");
  await page.getByRole("button", { name: "Daveti kabul et" }).click();
  await expect(page.getByText(/yeni bağlantı iste/)).toBeVisible();
  expect(
    await page.evaluate((key) => sessionStorage.getItem(key), draftKey),
  ).toBe("previous");
  await page.goto("/invite#" + invitation(account));
  await page.getByLabel("Görünen ad").fill("Aslı");
  await page.getByRole("button", { name: "Daveti kabul et" }).click();
  await expect(page).toHaveURL("/");
  expect(
    await page.evaluate((key) => sessionStorage.getItem(key), draftKey),
  ).toBeNull();
});

test("Back revalidates and an offline cache restore offers retry without exposing private rows", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/");
  await page.getByRole("article").first().getByRole("button").click();
  await expect(page.getByRole("status")).toHaveText("Kaydedildi");
  await page.goto("/saved");
  await page.evaluate(
    (key) => sessionStorage.setItem(key, "snapshot"),
    draftKey,
  );
  await page.goto("/");
  await page.goBack();
  await expect(page).toHaveURL("/saved");
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.context().setOffline(true);
  try {
    // Chromium automation may disable the back/forward cache.
    await page.evaluate(() => {
      window.dispatchEvent(
        new PageTransitionEvent("pagehide", { persisted: true }),
      );
      window.dispatchEvent(
        new PageTransitionEvent("pageshow", { persisted: true }),
      );
    });
    await expect(
      page.getByRole("button", { name: /Oturum doğrulanamadı/ }),
    ).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(0);
    expect(
      await page.evaluate((key) => sessionStorage.getItem(key), draftKey),
    ).toBe("snapshot");
  } finally {
    await page.context().setOffline(false);
  }
  await page.getByRole("button", { name: /Oturum doğrulanamadı/ }).click();
  await expect(page.getByRole("article")).toHaveCount(1);
  expect(
    await page.evaluate((key) => sessionStorage.getItem(key), draftKey),
  ).toBe("snapshot");
});
