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
