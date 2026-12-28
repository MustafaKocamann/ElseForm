import { signIn } from "./accounts";
import { expect, test, type Page } from "@playwright/test";

// K9 in docs/design/PRODUCT_DESIGN_SPEC.md sets the conditions and the budget.
// The sample photos are 15-26 KB. Real ones are larger and miss the LCP budget,
// see docs/PILOT_READINESS.md.
const RUNS = 5;
const SAVE = /^Kaydet —/;

const median = (values: number[]) =>
  values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];

/** A slow phone on a slow network. A new context starts with an empty cache. */
async function slowDown(page: Page) {
  const client = await page.context().newCDPSession(page);
  await client.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await client.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: 1_600_000 / 8,
    uploadThroughput: 1_600_000 / 8,
  });
}

async function readPage(page: Page) {
  return page.evaluate(async () => {
    await document.fonts.ready;
    const entries = (type: string) =>
      new Promise<PerformanceEntry[]>((resolve) => {
        new PerformanceObserver((list) => resolve(list.getEntries())).observe({
          type,
          buffered: true,
        });
        setTimeout(() => resolve([]), 500);
      });
    const shifts = (await entries("layout-shift")) as (PerformanceEntry & {
      value: number;
      hadRecentInput: boolean;
    })[];
    return {
      lcp: (await entries("largest-contentful-paint")).at(-1)!.startTime,
      cls: shifts
        .filter((shift) => !shift.hadRecentInput)
        .reduce((sum, shift) => sum + shift.value, 0),
      fonts: performance
        .getEntriesByType("resource")
        .filter((entry) => entry.name.endsWith(".woff2"))
        .reduce(
          (sum, entry) =>
            sum + (entry as PerformanceResourceTiming).transferSize,
          0,
        ),
    };
  });
}

/** From the touch to the frame that shows the new label. */
async function saveResponse(page: Page) {
  const button = page.getByRole("button", { name: SAVE }).first();
  await button.scrollIntoViewIfNeeded();
  await button.evaluate((element) => {
    const page = window as unknown as { response: Promise<number> };
    page.response = new Promise((resolve) => {
      let start = 0;
      element.addEventListener("pointerdown", (e) => (start = e.timeStamp), {
        once: true,
      });
      new MutationObserver((_, observer) => {
        observer.disconnect();
        requestAnimationFrame(() =>
          setTimeout(() => resolve(performance.now() - start)),
        );
      }).observe(element, {
        attributes: true,
        characterData: true,
        subtree: true,
      });
    });
  });
  await button.tap();
  return page.evaluate(
    () => (window as unknown as { response: Promise<number> }).response,
  );
}

for (const [name, path, cards] of [
  ["feed", "/", 12],
  ["direct detail", "/cards/37", 0],
] as const) {
  test(`the ${name} meets the loading and save budget on a slow phone`, async ({
    browser,
    baseURL,
  }) => {
    test.setTimeout(120_000);
    const runs: (Awaited<ReturnType<typeof readPage>> & { save: number })[] =
      [];
    for (let run = 0; run < RUNS; run++) {
      const context = await browser.newContext({
        baseURL,
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
        locale: "tr-TR",
      });
      try {
        const page = await context.newPage();
        await signIn(page);
        await slowDown(page);
        await page.goto(path, { waitUntil: "networkidle" });
        await expect(page.getByRole("article")).toHaveCount(cards);
        const loaded = await readPage(page);
        runs.push({ ...loaded, save: await saveResponse(page) });
      } finally {
        await context.close();
      }
    }
    // The pilot readiness record quotes these values.
    console.log(name, JSON.stringify(runs));
    const middle = (key: keyof (typeof runs)[number]) =>
      median(runs.map((run) => run[key]));
    expect(middle("lcp")).toBeLessThanOrEqual(2500);
    expect(middle("cls")).toBeLessThanOrEqual(0.1);
    expect(middle("save")).toBeLessThanOrEqual(200);
    for (const { fonts } of runs) {
      expect(fonts).toBeGreaterThan(0);
      expect(fonts).toBeLessThanOrEqual(160 * 1024);
    }
  });
}
