import { expect, it } from "vitest";
import { demo } from "./fixtures/demo";
import { readFileSync } from "node:fs";

it.each(["food", "life-hacks"])("ships a WebP fixture for %s", (name) => {
  const bytes = readFileSync(
    new URL("../../backend/tests/fixtures/" + name + ".webp", import.meta.url),
  );
  expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
});

it("pages through 37 publications in descending order and returns summaries only", async () => {
  let page = await demo.cards("all");
  expect(page.items).toHaveLength(12);
  expect(page.items[0]).toMatchObject({
    title: "Limonlu nohut salatası",
    category: "food",
    is_saved: false,
  });
  expect(page.items[0]).not.toHaveProperty("steps");
  const ids = page.items.map((card) => card.id);
  for (const count of [12, 12, 1]) {
    expect(page.next_cursor).toBeTruthy();
    page = await demo.cards("all", page.next_cursor);
    expect(page.items).toHaveLength(count);
    ids.push(...page.items.map((card) => card.id));
  }
  expect(new Set(ids).size).toBe(37);
  expect(page.next_cursor).toBeNull();
  expect(
    (await demo.cards("life_hacks")).items.every(
      (card) => card.category === "life_hacks",
    ),
  ).toBe(true);
  const card = await demo.detail(ids[0]);
  expect(card.trials.items).toHaveLength(5);
  expect(card.trials.items[0]).toMatchObject({ is_owner: true });
  expect(
    (await demo.trials(card.id, card.trials.next_cursor)).items,
  ).toHaveLength(1);
});
