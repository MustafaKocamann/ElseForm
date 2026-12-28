import { expect, test } from "@playwright/test";
import { invitation, signIn } from "./accounts";

const title = "Zeytinli erişte salatası";

// The budget is in section 2.3 of the client architecture document.
for (const extraPages of [0, 2])
  test(
    "a pilot member's main flow with " +
      extraPages +
      " extra pages uses " +
      (5 + extraPages) +
      " data requests",
    async ({ page }) => {
      await signIn(page, invitation("pilot-member"));
      const sent: string[] = [];
      page.on("request", (request) => {
        const { pathname, search } = new URL(request.url());
        if (pathname.startsWith("/api/") && !pathname.endsWith("/photo"))
          sent.push(
            request.method() +
              " " +
              pathname +
              search.replace(/cursor=[^&]+/, "cursor"),
          );
      });
      await page.goto("/");
      const cards = page.getByRole("article");
      await expect(cards).toHaveCount(12);
      for (let count = 24; count <= 12 * (1 + extraPages); count += 12) {
        await page
          .locator(".page-scroll")
          .evaluate((node) => (node.scrollTop = node.scrollHeight));
        await expect(cards).toHaveCount(count);
      }
      await page.getByLabel("Food", { exact: true }).check();
      await expect(page).toHaveURL("/?category=food");
      await expect(cards).toHaveCount(12);
      const link = page.getByRole("link", { name: title });
      const path = "/api" + (await link.getAttribute("href"));
      const id = path.split("/").at(-1);

      const opened = page.waitForResponse("**/api/me/pilot/views/*");
      await link.click();
      expect((await opened).status()).toBe(200);
      const dialog = page.getByRole("dialog", { name: title });
      await dialog.getByRole("button", { name: /Kaydet —/ }).click();
      await expect(
        dialog.getByRole("status").filter({ hasText: "Kaydedildi" }),
      ).toBeVisible();
      const note = "Limon da ekledim. " + crypto.randomUUID();
      await dialog.getByRole("button", { name: "Denedim" }).click();
      await dialog.getByLabel("Beğendim", { exact: true }).check();
      await dialog.getByLabel("Kısa not").fill(note);
      await dialog.getByRole("button", { name: "Sonucu paylaş" }).click();
      await expect(dialog.getByText(note)).toBeVisible();
      await dialog.getByRole("button", { name: "Kapat" }).click();
      await expect(dialog).toHaveCount(0);
      await expect(link).toBeFocused();
      await expect(
        cards
          .filter({ has: link })
          .getByRole("button", { name: /Kaydedildi,/ }),
      ).toBeVisible();

      expect(sent).toEqual([
        ...Array(extraPages).fill("GET /api/cards?cursor"),
        "GET /api/cards?category=food",
        "GET " + path,
        "PUT /api/me/pilot/views/" + id,
        "PUT /api/me/bookmarks/" + id,
        "POST " + path + "/trials",
      ]);
    },
  );
