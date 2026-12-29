import { createCard, invitations, openInQueue, signIn } from "./accounts";
import { expect, test, type Page } from "@playwright/test";

const enlarged = {
  content:
    "html{font-size:200%} *{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}",
};

async function fitsAcross(page: Page) {
  // The page scrolls inside its shell, so check both boxes.
  for (const selector of ["html", ".page-scroll"])
    expect(
      await page
        .locator(selector)
        .evaluateAll((nodes) =>
          nodes.every((node) => node.scrollWidth <= node.clientWidth),
        ),
    ).toBe(true);
}

/** Every control can be brought into view without scrolling sideways. */
async function controlsStayReachable(page: Page) {
  const controls = page
    .getByRole("main")
    .locator("a, button, input:not([type=file]), textarea");
  for (const control of await controls.all()) {
    if (!(await control.isVisible())) continue;
    await control.scrollIntoViewIfNeeded();
    const box = (await control.boundingBox())!;
    const width = page.viewportSize()!.width;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
  }
}

test("the share form, preview and private list fit a narrow viewport", async ({
  page,
}) => {
  await signIn(page);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/cards/new");
  await page.getByLabel("Food", { exact: true }).check();
  const title = "Ç".repeat(80);
  await page.getByLabel("Başlık").fill(title);
  await page
    .getByLabel("Fotoğraf", { exact: true })
    .setInputFiles("../backend/tests/fixtures/food.webp");
  await page.getByLabel("Evet").check();
  await page.getByLabel("Neyi farklı yaptın?").fill("Limon ekledim.");
  await page.getByLabel("Nasıl yaptın?").fill("Nohutla karıştırdım.");
  const main = page.getByRole("main");
  const submit = page.getByRole("button", { name: "İncelemeye gönder" });
  await submit.focus();
  await expect(submit).toBeInViewport({ ratio: 1 });
  expect(await main.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await submit.click();
  await main.getByRole("link", { name: "Kartlarım" }).click();
  await expect(main.getByRole("heading", { name: title })).toBeVisible();
  await expect(main.locator("img")).toHaveAttribute("alt", "");
  await page.evaluate(() => document.fonts.ready);
  expect(await main.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`navigation changes edges without clipping at layout breakpoints (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.getByRole("status")).toHaveText("Bağlantı hazır.");
    await page.evaluate(() => document.fonts.ready);
    const nav = page.getByRole("navigation", { name: "Ana gezinme" });
    const current = nav.getByRole("link", { name: "Keşfet" });
    await expect(current).toHaveAttribute("aria-current", "page");
    await expect(current).toHaveCSS("text-decoration-line", "underline");
    await expect(nav.getByText("İnceleme")).toHaveCount(0);

    for (const width of [
      320, 390, 671, 672, 673, 767, 768, 769, 1024, 1087, 1088, 1089, 1440,
    ]) {
      await page.setViewportSize({ width, height: 844 });
      const main = page.getByRole("main");
      const box = await main.boundingBox();
      const side = width >= 1088 ? 32 : width >= 672 ? 24 : 16;
      expect(box!.width).toBe(Math.min(1216, width - 2 * side));
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      for (const label of ["Keşfet", "Paylaş", "Kaydedilenler", "Kartlarım"]) {
        const item = nav.getByText(label, { exact: true });
        await expect(item).toBeInViewport({ ratio: 1 });
        const rect = (await item.boundingBox())!;
        expect(rect.width).toBeGreaterThanOrEqual(44);
        expect(rect.height).toBeGreaterThanOrEqual(44);
        if (width >= 1088 || label === "Kartlarım") {
          expect(rect.y + rect.height).toBeLessThanOrEqual(box!.y);
        } else {
          expect(rect.y).toBeGreaterThan(700);
        }
      }
    }
  });
}

test("Turkish fallback text stays visible while both web fonts are blocked", async ({
  page,
}) => {
  await page.route("**/*.woff2", (route) => route.abort());
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("Bağlantı hazır.");
  const text = "İşe yaradı, Işık, öğütülmüş, çığ. ";
  for (const locator of [
    page.getByRole("heading", { level: 1 }),
    page.getByRole("status"),
  ]) {
    await locator.evaluate((element, value) => {
      element.textContent = value;
    }, text);
    await expect(locator).toBeVisible();
    await expect(locator).toHaveText(text);
    expect(
      await locator.evaluate(
        (node) =>
          node.scrollWidth <= node.clientWidth &&
          node.scrollHeight <= node.clientHeight + 1,
      ),
    ).toBe(true);
  }
  const failed = await page.evaluate(async () => {
    await document.fonts.ready;
    return Array.from(document.fonts)
      .filter((font) => font.status === "error")
      .map((font) => font.family);
  });
  expect(failed.join(" ")).toContain("Literata");
  expect(failed.join(" ")).toContain("ElseForm Sans");
});

test("reflows at the 320 CSS pixel equivalent of 400% zoom on a 1280px screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 200 });
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("Bağlantı hazır.");
  await page.getByRole("button", { name: "Yenile" }).focus();
  await expect(page.getByRole("button", { name: "Yenile" })).toBeInViewport({
    ratio: 1,
  });
  const status = page.getByRole("status");
  await status.scrollIntoViewIfNeeded();
  await expect(status).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});

for (const colorScheme of ["light", "dark"] as const) {
  test(
    "card grid and detail reflow at each breakpoint in " + colorScheme,
    async ({ page }) => {
      await signIn(page);
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.goto("/");
      const cards = page.getByRole("article");
      await expect(cards).toHaveCount(12);
      for (const width of [
        320, 390, 671, 672, 673, 767, 768, 769, 1024, 1087, 1088, 1089, 1440,
      ]) {
        await page.setViewportSize({
          width,
          height: width === 1024 ? 600 : 844,
        });
        const first = (await cards.first().boundingBox())!;
        const count = await cards.evaluateAll(
          (nodes) =>
            nodes.filter(
              (node) =>
                node.getBoundingClientRect().top ===
                nodes[0].getBoundingClientRect().top,
            ).length,
        );
        expect(count).toBe(width >= 1088 ? 3 : width >= 672 ? 2 : 1);
        expect(first.x + first.width).toBeLessThanOrEqual(width);
        await cards.first().getByRole("link").click();
        const dialog = page.getByRole("dialog");
        await expect(
          dialog.getByRole("button", { name: "Denedim" }),
        ).toBeVisible();
        const box = (await dialog.boundingBox())!;
        expect(box.width).toBe(width < 768 ? width : 704);
        await page.keyboard.press("Escape");
        await expect(cards.first().getByRole("link")).toBeFocused();
      }
      await page.setViewportSize({ width: 320, height: 568 });
      await page.addStyleTag({
        content:
          "html{font-size:200%} *{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}",
      });
      await cards.first().getByRole("link").click();
      await page.getByRole("button", { name: "Denedim" }).click();
      const dialog = page.getByRole("dialog");
      const submit = dialog.getByRole("button", { name: "Sonucu paylaş" });
      await submit.focus();
      await expect(submit).toBeInViewport();
      expect(
        await dialog.evaluate((n) => n.scrollWidth <= n.clientWidth),
      ).toBeTruthy();
    },
  );
}

for (const colorScheme of ["light", "dark"] as const) {
  test(
    "the review queue and closing dialog reflow in " + colorScheme,
    async ({ page, browser, baseURL }) => {
      const [first, second] = invitations("new", "reviewer");
      const author = await browser.newPage({ baseURL });
      const title = crypto.randomUUID() + "Ç".repeat(44);
      try {
        await signIn(author, first);
        await createCard(author, title);
      } finally {
        await author.close();
      }
      await signIn(page, second);
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await openInQueue(page, title);
      await page.evaluate(() => document.fonts.ready);
      const nav = page.getByRole("navigation", { name: "Ana gezinme" });
      const main = page.getByRole("main");
      for (const width of [320, 390, 671, 672, 768, 1087, 1088, 1440]) {
        await page.setViewportSize({ width, height: 844 });
        for (const label of ["Kartlarım", "İnceleme"]) {
          const link = nav.getByRole("link", { name: label });
          await expect(link).toBeInViewport({ ratio: 1 });
          const box = (await link.boundingBox())!;
          expect(box.width).toBeGreaterThanOrEqual(44);
          expect(box.height).toBeGreaterThanOrEqual(44);
        }
        expect(
          await main.evaluate((el) => el.scrollWidth <= el.clientWidth),
        ).toBe(true);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width);
      }
      await page.setViewportSize({ width: 320, height: 568 });
      await page.addStyleTag(enlarged);
      const refuse = page.getByRole("button", { name: "Reddet" });
      await refuse.click();
      await refuse.focus();
      await expect(refuse).toBeInViewport({ ratio: 1 });
      expect(
        await main.evaluate((el) => el.scrollWidth <= el.clientWidth),
      ).toBe(true);

      await page.goto("/");
      await page.addStyleTag(enlarged);
      await page.getByRole("link", { name: "Limonlu nohut salatası" }).click();
      await page
        .getByRole("button", { name: "Güvenlik nedeniyle kapat" })
        .click();
      const dialog = page.getByRole("dialog", { name: "Kart kapatılsın mı?" });
      const confirm = dialog.getByRole("button", { name: "Kartı kapat" });
      await confirm.focus();
      await expect(confirm).toBeInViewport({ ratio: 1 });
      expect(
        await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth),
      ).toBe(true);
    },
  );
}

for (const colorScheme of ["light", "dark"] as const) {
  test(
    "the remaining screens reflow at each breakpoint in " + colorScheme,
    async ({ page }) => {
      test.slow();
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      // Keep one invitation unused, so its form can be opened after signing in.
      const [account, unused] = invitations("new", "new");
      await signIn(page, account);
      const title = "Ç".repeat(80);
      await createCard(page, title);
      const card = page.getByRole("article").first();
      await page.goto("/");
      await card.getByRole("button", { name: /Kaydet —/ }).click();
      await expect(page.getByRole("status")).toHaveText("Kaydedildi");

      for (const [path, ready] of [
        ["/invite#" + unused, page.getByLabel("Görünen ad")],
        ["/cards/new", page.getByLabel("Başlık")],
        ["/mine", page.getByRole("heading", { name: title })],
        ["/saved", card],
        ["/cards/37", page.getByRole("button", { name: "Denedim" })],
      ] as const) {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto(path);
        await expect(ready).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        for (const [width, height] of [
          [320, 568],
          [390, 844],
          [844, 390],
          [671, 844],
          [672, 844],
          [767, 844],
          [768, 1024],
          [1024, 768],
          [1087, 844],
          [1088, 844],
          [1440, 900],
          // 400% zoom on a 1280 pixel wide screen.
          [320, 256],
        ]) {
          await page.setViewportSize({ width, height });
          await fitsAcross(page);
        }
        await page.setViewportSize({ width: 320, height: 568 });
        await page.addStyleTag(enlarged);
        await fitsAcross(page);
        await controlsStayReachable(page);
      }
    },
  );
}
