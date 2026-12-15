import { expect, test, type Page } from "@playwright/test";
import { invitation, signIn } from "./accounts";

async function accept(page: Page) {
  await page.getByLabel("Görünen ad").fill("Deniz");
  const response = page.waitForResponse("**/api/invites/accept");
  await page.getByRole("button", { name: "Daveti kabul et" }).click();
  return response;
}

test("back navigation restores a clean URL without accepting the preview", async ({
  page,
}) => {
  let requests = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/api/invites/accept")) requests++;
  });
  await page.goto("/invite#" + invitation());
  await expect.poll(() => new URL(page.url()).hash.length).toBe(0);
  await page.goto("/");
  const restored: boolean[] = [];
  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame()) restored.push(!new URL(frame.url()).hash);
  });
  await page.goBack();
  await expect(page).toHaveURL("/invite");
  expect(restored[0]).toBe(true);
  expect(requests).toBe(0);
});

test("a second link on the same page replaces the pending invitation", async ({
  page,
}) => {
  const first = invitation();
  const second = invitation();
  await page.goto("/invite#" + first);
  await expect(page).toHaveURL("/invite");
  await page.getByLabel("Görünen ad").fill("Ece");
  await page.evaluate((value) => {
    location.hash = value;
  }, second);
  await expect.poll(() => new URL(page.url()).hash.length).toBe(0);
  await expect(page.getByLabel("Görünen ad")).toHaveValue("");
  const result = await accept(page);
  expect(result.request().postDataJSON().token === second).toBe(true);
  expect(result.status()).toBe(200);
  await expect(page).toHaveURL("/");
  await signIn(page, first);
});

test("expired invitations show the same recovery as used invitations", async ({
  page,
}) => {
  await page.goto("/invite#" + invitation("expired"));
  expect((await accept(page)).status()).toBe(410);
  await expect(page.getByText(/yeni bağlantı iste/)).toBeVisible();
});

test("a fresh invitation restores the original name and private save", async ({
  page,
}) => {
  const user = await signIn(page);
  await page.goto("/");
  const card = page.getByRole("article").first();
  const href = await card.getByRole("link").getAttribute("href");
  await card.getByRole("button").click();
  await expect(page.getByRole("status")).toHaveText("Kaydedildi");
  await page.context().clearCookies();
  await page.goto("/invite#" + invitation(user));
  let identity: { id: number; name: string } | undefined;
  await page.route("**/api/invites/accept", async (route) => {
    const response = await route.fetch();
    const { id, name } = await response.json();
    identity = { id, name };
    await route.fulfill({ response });
  });
  expect((await accept(page)).status()).toBe(200);
  expect(identity).toEqual({ id: user, name: "Aslı" });
  await expect(page).toHaveURL("/");
  await page.goto("/saved");
  await expect(page.getByRole("article").getByRole("link")).toHaveAttribute(
    "href",
    href!,
  );
});

test("a preview leaves the token usable exactly once, explicit acceptance opens discovery", async ({
  page,
}) => {
  const token = invitation();
  await page.goto("/invite#" + token);
  await expect(page).toHaveURL("/invite");
  await expect(
    page.getByRole("button", { name: "Daveti kabul et" }),
  ).toBeVisible();
  await page.goto("/");
  await page.goto("/invite#" + token);
  await page.getByLabel("Görünen ad").fill("Aslı");
  await page.getByRole("button", { name: "Daveti kabul et" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("article")).toHaveCount(12);
  await page.goto("/invite#" + token);
  await page.getByLabel("Görünen ad").fill("Aslı");
  await page.getByRole("button", { name: "Daveti kabul et" }).click();
  await expect(page.getByText(/yeni bağlantı iste/)).toBeVisible();
});
