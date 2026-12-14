import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { build } from "rolldown";

// Run the real controls with the application's compiled CSS, without shipping a test route.
let script: string;
test.beforeAll(async () => {
  const { output } = await build({
    input: "e2e/controls.tsx",
    platform: "browser",
    // Every module in this fixture executes in the browser.
    onLog(level, log, forward) {
      if (log.code !== "MODULE_LEVEL_DIRECTIVE") forward(level, log);
    },
    transform: { define: { "process.env.NODE_ENV": '"production"' } },
    output: { format: "iife" },
    write: false,
  });
  script = output[0].code;
});

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  const styles = await page
    .locator('link[rel="stylesheet"]')
    .evaluateAll((links) => links.map((link) => link.outerHTML).join(""));
  await page.setContent(
    `<!doctype html><html lang="tr"><head><title>Deneme</title>${styles}</head><body><div id="root"></div></body></html>`,
  );
  await page.addScriptTag({ content: script });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
});

test("card and detail layouts keep reading order across their breakpoints", async ({
  page,
}) => {
  for (const width of [320, 671, 672, 768, 1087, 1088, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const cards = await page
      .locator(".card-grid > p")
      .evaluateAll((nodes) =>
        nodes.map((node) => node.getBoundingClientRect().top),
      );
    expect(cards.filter((y) => y === cards[0])).toHaveLength(
      width < 672 ? 1 : width < 1088 ? 2 : 3,
    );
    const [photo, content] = await page
      .locator(".detail-layout > div")
      .evaluateAll((nodes) =>
        nodes.map((node) => node.getBoundingClientRect()),
      );
    if (width < 1088) {
      expect(content.top).toBeGreaterThan(photo.top);
    } else {
      expect(content.top).toBe(photo.top);
      expect(content.left).toBeGreaterThan(photo.right);
      expect((photo.width + 24) / (content.width + 24)).toBeCloseTo(5 / 7, 2);
    }
  }
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`dialog fits its viewport, names the form and traps keyboard focus (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.setViewportSize({ width: 390, height: 844 });
    const trigger = page.getByRole("button", { name: "Detayı aç" });
    await trigger.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: /İşe yaradı/ });
    await expect(dialog.getByRole("heading")).toBeFocused();
    await expect(dialog).toHaveCSS("animation-duration", "0s");
    const close = dialog.getByRole("button", { name: "Kapat" });
    await page.keyboard.press("Tab");
    await expect(close).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    const last = dialog.getByRole("button", { name: "Notu sil" });
    await expect(last).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(close).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("ArrowRight");
    const selected = dialog.getByRole("radio", { name: "Kısmen işe yaradı" });
    await expect(selected).toBeChecked();
    await expect(selected).toBeFocused();
    for (const width of [320, 767, 768, 769, 1024, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      const box = (await dialog.boundingBox())!;
      expect(box.width).toBe(width < 768 ? width : 704);
      expect(box.x).toBe((width - box.width) / 2);
      if (width < 768) expect(box.height).toBe(844);
      else expect(box.y).toBeGreaterThan(0);
      expect(
        await dialog.evaluate((node) => node.scrollWidth <= node.clientWidth),
      ).toBe(true);
    }
    const { violations, incomplete } = await new AxeBuilder({ page }).analyze();
    expect(violations).toEqual([]);
    // axe requests a keyboard check for every potential Tab stop outside a modal.
    for (const finding of incomplete) {
      expect(finding.id).toBe("aria-hidden-focus");
      for (const node of finding.nodes) {
        const targets =
          node.all.find((item) => item.id === "focusable-modal-open")
            ?.relatedNodes ?? [];
        expect(targets.length).toBeGreaterThan(0);
        for (const target of targets) {
          expect(target.target).toHaveLength(1);
          const element = page.locator(String(target.target[0]));
          await element.evaluate((el) => (el as HTMLElement).focus());
          await expect(element).not.toBeFocused();
          await expect(dialog.locator(":focus")).toHaveCount(1);
        }
      }
    }
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
    await expect(dialog).toHaveCount(0);
  });
}

test("uses the full touch target and a visible focus ring in forced colors", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.getByRole("button", { name: "Detayı aç" }).click();
  const choices = page.getByRole("group").locator("label");
  const controls = page
    .getByRole("dialog")
    .getByRole("button")
    .or(choices)
    .or(page.getByRole("textbox"));
  for (const control of await controls.all()) {
    const rect = (await control.boundingBox())!;
    expect(Math.min(rect.width, rect.height)).toBeGreaterThanOrEqual(44);
  }
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await expect(page.getByRole("radio").first()).toBeChecked();
  await expect(choices.first()).toHaveCSS("outline-style", "solid");
  await expect(choices.first()).toHaveCSS("outline-offset", "2px");
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`200% text and WCAG spacing remain usable when the viewport shrinks (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.addStyleTag({
      content: `
      html { font-size: 200% }
      * { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important }
      p { margin-block-end: 2em !important }
    `,
    });
    const field = page.getByRole("textbox", { name: "Başlık" });
    for (const [width, height] of [
      [320, 568],
      [844, 390],
      [390, 844],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width, height });
      const skip = page.getByRole("link", { name: "Ana içeriğe geç" });
      await skip.focus();
      await expect(skip).toBeInViewport({ ratio: 1 });
      const overflow = await page.evaluate(() =>
        Array.from(
          document.querySelectorAll(
            "html, .page-scroll, .nav-actions, main, h1, p, a, button",
          ),
        )
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => el.outerHTML.slice(0, 80)),
      );
      expect(overflow).toEqual([]);
      await field.scrollIntoViewIfNeeded();
      await field.focus();
      await expect(field).toBeInViewport({ ratio: 1 });
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await field.fill("Işık");
    await page.setViewportSize({ width: 390, height: 440 });
    await expect(field).toBeFocused();
    await expect(field).toBeInViewport({ ratio: 1 });
    const input = (await field.boundingBox())!;
    const nav = (await page
      .getByRole("link", { name: "Keşfet" })
      .boundingBox())!;
    expect(input.y + input.height).toBeLessThan(nav.y);
  });
}

test("the focused page field stays visible below wrapped navigation at 200%", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addStyleTag({
    content: `
      html { font-size: 200% }
      * { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important }
      p { margin-block-end: 2em !important }
    `,
  });
  await expect(page.getByRole("link", { name: "İnceleme" })).toBeVisible();
  const field = page.getByRole("textbox", { name: "Başlık" });
  await field.fill("Işık");
  await page.setViewportSize({ width: 320, height: 300 });
  await expect(field).toBeFocused();
  await expect(field).toBeInViewport({ ratio: 1 });
  await expect(field).toHaveValue("Işık");
  await page.setViewportSize({ width: 320, height: 568 });
  await expect(field).toBeInViewport({ ratio: 1 });
});

test("modal content reflows at 200% and keeps the note above the keyboard", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addStyleTag({ content: "html { font-size: 200% }" });
  const trigger = page.getByRole("button", { name: "Detayı aç" });
  await trigger.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAttribute("aria-modal", "true");
  await expect(dialog).toHaveCSS("animation-duration", "0.18s");
  await expect(dialog).toHaveCSS("overflow-y", "auto");
  const note = dialog.getByRole("textbox");
  await note.fill("Öğütülmüş çekirdek");
  await page.setViewportSize({ width: 320, height: 300 });
  await expect(note).toBeInViewport({ ratio: 1 });
  await expect(note).toBeFocused();
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});

test.describe("touch navigation", () => {
  test.use({ hasTouch: true, reducedMotion: "reduce" });

  test("navigation and full-screen dialog stay inside the safe area", async ({
    page,
  }) => {
    const client = await page.context().newCDPSession(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await client.send("Emulation.setSafeAreaInsetsOverride", {
      insets: { top: 47, bottom: 34 },
    });
    const home = page.getByRole("link", { name: "Keşfet" });
    const box = (await home.boundingBox())!;
    expect(844 - box.y - box.height).toBe(34 + 8);
    const skip = page.getByRole("link", { name: "Ana içeriğe geç" });
    await page.keyboard.press("Tab");
    await expect(skip).toBeFocused();
    expect((await skip.boundingBox())!.y).toBeGreaterThanOrEqual(47);

    await page.setViewportSize({ width: 667, height: 375 });
    await client.send("Emulation.setSafeAreaInsetsOverride", {
      insets: { left: 44, right: 44, bottom: 21 },
    });
    expect((await skip.boundingBox())!.x).toBeGreaterThanOrEqual(44);
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "Detayı aç" }).tap();
    const dialog = page.getByRole("dialog");
    const close = dialog.getByRole("button", { name: "Kapat" });
    const title = (await dialog.getByRole("heading").boundingBox())!;
    const button = (await close.boundingBox())!;
    expect(title.x).toBeGreaterThanOrEqual(44);
    expect(button.x + button.width).toBeLessThanOrEqual(667 - 44);
    await close.tap();
    await expect(dialog).toHaveCount(0);
  });
});
