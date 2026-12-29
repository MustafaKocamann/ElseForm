import { createCard, invitations, openInQueue, signIn } from "./accounts";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

test("initial paint follows the system theme without scripting", async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({
    baseURL,
    javaScriptEnabled: false,
    colorScheme: "light",
  });
  await page.goto("/");
  const body = page.locator("body");
  await expect(body).toHaveCSS("background-color", "rgb(247, 244, 234)");
  await expect(body).toHaveCSS("color", "rgb(25, 51, 47)");
  await expect(body).toHaveCSS("color-scheme", "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(body).toHaveCSS("background-color", "rgb(16, 36, 34)");
  await expect(body).toHaveCSS("color", "rgb(247, 244, 234)");
  await expect(body).toHaveCSS("color-scheme", "dark");
  await page.close();
});

test("Turkish headings and body text use only the two same-origin fonts within budget", async ({
  page,
  baseURL,
}) => {
  const urls: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "font") urls.push(request.url());
  });
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("Bağlantı hazır.");
  const sample = "İşe yaradı Işık öğütülmüş çığ ÇĞİÖŞÜ çğıöşü ÂÎÛâîû";
  const bytes = await page.evaluate(async (text) => {
    for (const selector of ["h1", "[role=status]"]) {
      document.querySelector(selector)!.textContent = text;
    }
    await document.fonts.ready;
    return performance
      .getEntriesByType("resource")
      .filter((entry) => entry.name.endsWith(".woff2"))
      .reduce(
        (sum, entry) => sum + (entry as PerformanceResourceTiming).transferSize,
        0,
      );
  }, sample);
  expect(urls).toHaveLength(2);
  for (const url of urls)
    expect(new URL(url).origin).toBe(new URL(baseURL!).origin);
  expect(bytes).toBeGreaterThan(0);
  expect(bytes).toBeLessThanOrEqual(160 * 1024);

  const client = await page.context().newCDPSession(page);
  await client.send("DOM.enable");
  await client.send("CSS.enable");
  const { root } = await client.send("DOM.getDocument");
  for (const [selector, family] of [
    ["h1", "Literata"],
    ["[role=status]", "ElseForm Sans"],
  ]) {
    const { nodeId } = await client.send("DOM.querySelector", {
      nodeId: root.nodeId,
      selector,
    });
    const { fonts } = await client.send("CSS.getPlatformFontsForNode", {
      nodeId,
    });
    expect(fonts).toHaveLength(1);
    expect(fonts[0].isCustomFont).toBe(true);
    expect(fonts[0].familyName).toContain(family);
  }
});

test("skip link reaches the main content and a keyboard retry restores the connection", async ({
  page,
}) => {
  await page.route("**/api/health", (route) => route.fulfill({ status: 503 }));
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("Bağlantı kurulamadı.");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Ana içeriğe geç" });
  await expect(skip).toBeFocused();
  await expect(skip).toHaveCSS("outline-width", "3px");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await page.keyboard.press("Tab");
  const retry = page.getByRole("button", { name: "Yenile" });
  await expect(retry).toBeFocused();
  await page.unroute("**/api/health");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status")).toHaveText("Bağlantı hazır.");
  await expect(retry).toBeFocused();
});

async function checkModalAccessibility(page: Page) {
  const dialog = page.getByRole("dialog");
  const { violations, incomplete } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
  await expect(page.locator(".app-shell")).toHaveJSProperty("inert", true);
  // Check each potential focus target reported by axe, including Radix guards.
  for (const finding of incomplete) {
    // Content above or below the scrollport needs a conclusive audit in view.
    if (finding.id === "color-contrast") {
      const top = await dialog.evaluate((el) => el.scrollTop);
      const panel = (await dialog.boundingBox())!;
      expect(finding.nodes.length).toBeGreaterThan(0);
      for (const node of finding.nodes) {
        expect(node.target).toHaveLength(1);
        const selector = String(node.target[0]);
        const target = page.locator(selector);
        expect(
          await target.evaluate((el) => !!el.closest('[role="dialog"]')),
        ).toBe(true);
        const rect = (await target.boundingBox())!;
        expect(
          rect.y < panel.y || rect.y + rect.height > panel.y + panel.height,
        ).toBe(true);
        await target.evaluate((el) =>
          el.scrollIntoView({ block: "center", behavior: "instant" }),
        );
        await expect(target).toBeInViewport({ ratio: 1 });
        const visible = (await target.boundingBox())!;
        expect(visible.y).toBeGreaterThan(panel.y);
        expect(visible.y + visible.height).toBeLessThan(panel.y + panel.height);
        const audit = await new AxeBuilder({ page })
          .include(selector)
          .withRules(["color-contrast"])
          .analyze();
        expect(audit.violations).toEqual([]);
        expect(audit.incomplete).toEqual([]);
        expect(audit.passes.map((rule) => rule.id)).toContain("color-contrast");
        await dialog.evaluate((el, y) => (el.scrollTop = y), top);
      }
      continue;
    }
    expect(finding.id).toBe("aria-hidden-focus");
    for (const node of finding.nodes) {
      const targets =
        node.all.find((item) => item.id === "focusable-modal-open")
          ?.relatedNodes ?? [];
      expect(targets.length).toBeGreaterThan(0);
      for (const target of targets) {
        expect(target.target).toHaveLength(1);
        const outside = page.locator(String(target.target[0]));
        await outside.evaluate((el) => (el as HTMLElement).focus());
        await expect(outside).not.toBeFocused();
        await expect(dialog.locator(":focus")).toHaveCount(1);
      }
    }
  }
}

/** For a confirmation above a page or another dialog, which it covers. */
async function checkConfirmation(page: Page) {
  const full = await new AxeBuilder({ page }).analyze();
  expect(full.violations).toEqual([]);
  const { incomplete, passes } = await new AxeBuilder({ page })
    .include('[role="dialog"]:not([aria-hidden="true"])')
    .analyze();
  expect(incomplete.map((result) => result.id)).toEqual([]);
  expect(passes.map((rule) => rule.id)).toContain("color-contrast");
  const dialog = page.getByRole("dialog");
  const stops = await dialog.locator("button, textarea").count();
  for (let i = 0; i <= stops; i++) {
    await page.keyboard.press("Tab");
    await expect(dialog.locator(":focus")).toHaveCount(1);
  }
}

async function checkAccessibility(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  const { violations, incomplete } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
  expect(incomplete.map((result) => result.id)).toEqual([]);
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`shell has no axe violations and navigation is reachable (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/");
    await expect(page.getByRole("status")).toHaveText("Bağlantı hazır.");
    await expect(page.getByRole("link", { name: "Keşfet" })).toBeVisible();
    await page.getByRole("link", { name: "Keşfet" }).click({ trial: true });
    await checkAccessibility(page);
  });
}

test("theme switches apply matching text and background colors immediately with motion enabled", async ({
  page,
}) => {
  await page.emulateMedia({
    colorScheme: "light",
    reducedMotion: "no-preference",
  });
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("Bağlantı hazır.");
  for (const [colorScheme, action, ink] of [
    ["dark", "rgb(132, 222, 196)", "rgb(12, 43, 37)"],
    ["light", "rgb(0, 92, 80)", "rgb(255, 255, 255)"],
  ] as const) {
    await page.emulateMedia({ colorScheme });
    const colors = await page.evaluate(() => {
      const button = document.querySelector("button")!;
      const link = document.querySelector("a[aria-current]")!;
      // Sample the start of any transition, independent of frame timing.
      for (const element of [button, link]) {
        for (const animation of element.getAnimations()) {
          animation.currentTime = 0;
        }
      }
      return {
        fill: getComputedStyle(button).backgroundColor,
        text: getComputedStyle(button).color,
        link: getComputedStyle(link).color,
      };
    });
    expect(colors).toEqual({ fill: action, text: ink, link: action });
  }
});

test("button and focus colors track system changes, including reduced motion", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("Bağlantı hazır.");
  const button = page.getByRole("button", { name: "Yenile" });
  for (const [colorScheme, normal, hover, pressed, ink, ring] of [
    [
      "light",
      "rgb(0, 92, 80)",
      "rgb(0, 77, 67)",
      "rgb(0, 60, 53)",
      "rgb(255, 255, 255)",
      "rgb(40, 87, 176)",
    ],
    [
      "dark",
      "rgb(132, 222, 196)",
      "rgb(156, 234, 211)",
      "rgb(107, 202, 176)",
      "rgb(12, 43, 37)",
      "rgb(169, 200, 255)",
    ],
  ] as const) {
    await page.mouse.move(0, 0);
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await expect(button).toHaveCSS("transition-duration", "0s");
    await expect(button).toHaveCSS("background-color", normal);
    await expect(button).toHaveCSS("color", ink);
    await page.keyboard.press("Tab");
    await button.focus();
    await expect(button).toHaveCSS("outline-color", ring);
    await button.hover();
    await expect(button).toHaveCSS("background-color", hover);
    await page.mouse.down();
    await expect(button).toHaveCSS("background-color", pressed);
    await page.mouse.move(0, 0);
    await page.mouse.up();
  }
});

for (const colorScheme of ["light", "dark"] as const) {
  test(
    "keyboard and axe cover discovery, trial errors and success in " +
      colorScheme,
    async ({ page }) => {
      await signIn(page);
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.goto("/");
      await page.getByLabel("Tümü").focus();
      await page.keyboard.press("ArrowRight");
      await expect(page.getByLabel("Food", { exact: true })).toBeChecked();
      const first = page.getByRole("link", { name: "Limonlu nohut salatası" });
      await expect(first).toBeVisible();
      await checkAccessibility(page);
      await page.keyboard.press("Tab");
      await expect(first).toBeFocused();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");
      const link = page.getByRole("link", {
        name: "Köz biberli bulgur salatası",
      });
      await expect(link).toBeFocused();
      await page.keyboard.press("Enter");
      const dialog = page.getByRole("dialog");
      await expect(
        dialog.getByRole("button", { name: "Denedim" }),
      ).toBeVisible();
      await checkModalAccessibility(page);
      for (let i = 0; i < 3; i++) await page.keyboard.press("Tab");
      await expect(
        dialog.getByRole("button", { name: "Denedim" }),
      ).toBeFocused();
      await page.keyboard.press("Enter");
      await page.keyboard.press("Space");
      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");
      await expect(
        dialog.getByLabel("Fotoğraf", { exact: true }),
      ).toBeFocused();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Enter");
      const note = dialog.getByLabel("Kısa not");
      await expect(note).toHaveAttribute("aria-invalid", "true");
      await expect(note).toHaveAccessibleDescription(/Kısa bir not yaz/);
      await expect(note).toBeFocused();
      await expect(note).toBeInViewport({ ratio: 1 });
      await checkModalAccessibility(page);
      await expect(note).toBeFocused();
      await expect(note).toBeInViewport({ ratio: 1 });
      await page.keyboard.type("Limon iyi geldi.");
      await page.keyboard.press("Tab");
      await expect(
        dialog.getByLabel("Fotoğraf", { exact: true }),
      ).toBeFocused();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Enter");
      await expect(dialog.getByRole("status")).toHaveText("Denemen paylaşıldı");
      await checkModalAccessibility(page);
      await page.keyboard.press("Escape");
      await expect(link).toBeFocused();
    },
  );
}

test("only verified pages enable both private destinations", async ({
  page,
}) => {
  const nav = page.getByRole("navigation");
  const share = nav.getByRole("link", { name: "Paylaş" });
  const mine = nav.getByRole("link", { name: "Kartlarım" });
  await page.goto("/");
  await expect(nav.getByText("Paylaş")).toBeVisible();
  await expect(share).toHaveCount(0);
  await expect(mine).toHaveCount(0);
  await signIn(page);
  await page.goto("/cards/bad-id");
  await expect(page.getByText("İçerik artık erişilebilir değil")).toBeVisible();
  await expect(share).toHaveCount(0);
  await expect(mine).toHaveCount(0);
  for (const path of ["/", "/saved", "/cards/37", "/cards/new", "/mine"]) {
    await page.goto(path);
    await expect(share).toHaveAttribute("href", "/cards/new");
    await expect(mine).toHaveAttribute("href", "/mine");
    await expect(nav.getByText("İnceleme")).toHaveCount(0);
  }
});

for (const colorScheme of ["light", "dark"] as const) {
  test(
    "keyboard order, field errors and author navigation in " + colorScheme,
    async ({ page }) => {
      await signIn(page);
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.goto("/mine");
      await expect(page.getByText("Henüz kart paylaşmadın.")).toBeVisible();
      await checkAccessibility(page);
      await page.getByRole("link", { name: "Paylaş" }).focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL("/cards/new");
      await expect(page.getByRole("link", { name: "Paylaş" })).toHaveAttribute(
        "aria-current",
        "page",
      );
      await checkAccessibility(page);
      const submit = page.getByRole("button", { name: "İncelemeye gönder" });
      await submit.focus();
      await page.keyboard.press("Enter");
      const food = page.getByLabel("Food", { exact: true });
      await expect(food).toBeFocused();
      await expect(food).toHaveAccessibleDescription(/.+/);
      await expect(food).toHaveAttribute("aria-invalid", "true");
      await checkAccessibility(page);
      await page.keyboard.press("Space");
      for (const label of [
        "Başlık",
        "Fotoğraf",
        "Neyi farklı yaptın?",
        "Neye ihtiyacın var?",
        "Nasıl yaptın?",
        "Tahmini dakika",
      ]) {
        await page.keyboard.press("Tab");
        const control = page.getByLabel(label, { exact: true });
        await expect(control).toBeFocused();
        await expect(control).toBeInViewport();
        if (label === "Fotoğraf") {
          await expect(control).toHaveAttribute("aria-invalid", "true");
          await expect(control).toHaveAccessibleDescription(/JPEG/);
        }
      }
      await page.keyboard.press("Tab");
      await expect(submit).toBeFocused();
    },
  );
}

for (const colorScheme of ["light", "dark"] as const) {
  test(
    "keyboard and axe cover the review queue in " + colorScheme,
    async ({ page, browser, baseURL }) => {
      const [first, second] = invitations("new", "reviewer");
      const author = await browser.newPage({ baseURL });
      const title = "İnceleme " + crypto.randomUUID();
      try {
        await signIn(author, first);
        await createCard(author, title);
      } finally {
        await author.close();
      }
      await signIn(page, second);
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await openInQueue(page, title);
      await expect(
        page.getByRole("link", { name: "İnceleme" }),
      ).toHaveAttribute("aria-current", "page");
      const approve = page.getByRole("button", { name: "Onayla" });
      const refuse = page.getByRole("button", { name: "Reddet" });
      await expect(approve).toBeEnabled();
      await checkAccessibility(page);
      await approve.focus();
      await page.keyboard.press("Tab");
      await expect(refuse).toBeFocused();
      await page.keyboard.press("Enter");
      const reason = page.getByLabel("Gerekçe");
      await expect(reason).toBeFocused();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");
      await expect(refuse).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(reason).toBeFocused();
      await expect(reason).toHaveAttribute("aria-invalid", "true");
      await expect(reason).toHaveAccessibleDescription(/Gerekçeyi yaz/);
      await checkAccessibility(page);
      await page.keyboard.press("Tab");
      await page.keyboard.press("Enter");
      await expect(refuse).toBeFocused();
    },
  );
  test(
    "keyboard and axe cover the close and archive dialogs in " + colorScheme,
    async ({ page }) => {
      const [reviewer, seededAuthor] = invitations("reviewer", 1);
      await signIn(page, reviewer);
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.goto("/");
      await page.getByRole("link", { name: "Limonlu nohut salatası" }).click();
      const close = page.getByRole("button", {
        name: "Güvenlik nedeniyle kapat",
      });
      await close.focus();
      await page.keyboard.press("Enter");
      const dialog = page.getByRole("dialog", { name: "Kart kapatılsın mı?" });
      await expect(dialog.getByRole("heading")).toBeFocused();
      await dialog.getByRole("button", { name: "Kartı kapat" }).click();
      await expect(dialog.getByLabel("Gerekçe")).toBeFocused();
      await checkConfirmation(page);
      await page.keyboard.press("Escape");
      await expect(close).toBeFocused();

      // The first seeded author has published cards. Nothing is archived here.
      await signIn(page, seededAuthor);
      await page.goto("/mine");
      const archive = page.getByRole("button", { name: /^Arşivle/ }).first();
      await checkAccessibility(page);
      await archive.focus();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("dialog").getByRole("heading")).toBeFocused();
      await checkConfirmation(page);
      await page.keyboard.press("Escape");
      await expect(archive).toBeFocused();
    },
  );
}

for (const colorScheme of ["light", "dark"] as const) {
  test(
    "keyboard and axe cover the invitation and full pages in " + colorScheme,
    async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      const [token, expired] = invitations("new", "expired");
      await page.goto("/invite#" + expired);
      const name = page.getByLabel("Görünen ad");
      const accept = page.getByRole("button", { name: "Daveti kabul et" });
      await name.fill("Aslı");
      await checkAccessibility(page);
      await accept.click();
      await expect(page.getByText(/yeni bağlantı iste/)).toBeVisible();
      await checkAccessibility(page);

      await page.goto("/");
      await page.goto("/invite#" + token);
      await name.focus();
      await page.keyboard.type("Aslı");
      await page.keyboard.press("Tab");
      await expect(accept).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("article")).toHaveCount(12);

      await page.goto("/saved");
      await expect(page.getByText("Henüz kart kaydetmedin")).toBeVisible();
      await checkAccessibility(page);
      await page.goto("/cards/37");
      await expect(page.getByRole("button", { name: "Denedim" })).toBeVisible();
      await checkAccessibility(page);
      for (const path of ["/cards/999999", "/review"]) {
        await page.goto(path);
        await expect(
          page.getByRole("heading", {
            name: "İçerik artık erişilebilir değil",
          }),
        ).toBeVisible();
        await checkAccessibility(page);
      }

      // The card disappears while its full page is open.
      await page.goto("/cards/37");
      await page.route("**/api/cards/37", (route) =>
        route.fulfill({ status: 404, json: { detail: "Not Found" } }),
      );
      await page.route("**/api/me/bookmarks/37", (route) =>
        route.fulfill({ status: 404, json: { detail: "Not Found" } }),
      );
      await page.getByRole("button", { name: /Kaydet —/ }).click();
      await expect(
        page
          .getByRole("status")
          .getByRole("heading", { name: "İçerik artık erişilebilir değil" }),
      ).toBeVisible();
      await checkAccessibility(page);
    },
  );
}
