// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { Providers } from "../app/providers";
import { demo } from "./fixtures/demo";
const api = demo;
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

import { Feed } from "../components/cards/Feed";

it("keeps focus and the last URL filter when food arrives late", async () => {
  const user = userEvent.setup();
  const food = Promise.withResolvers<Awaited<ReturnType<typeof demo.cards>>>();
  const first = await demo.cards("all"),
    hacks = await demo.cards("life_hacks");
  vi.spyOn(api, "cards")
    .mockResolvedValueOnce(first)
    .mockReturnValueOnce(food.promise)
    .mockResolvedValueOnce(hacks);
  render(
    <Providers api={demo}>
      <Feed initialFilter="all" />
    </Providers>,
  );
  await screen.findByRole("link", { name: "Limonlu nohut salatası" });
  await user.click(screen.getByLabelText("Food"));
  await user.keyboard("{ArrowRight}");
  const last = screen.getByLabelText("Life Hacks");
  expect(last).toBeChecked();
  expect(last).toHaveFocus();
  expect(location.search).toBe("?category=life_hacks");
  await screen.findByRole("link", { name: "Kablo uçlarına renkli mandallar" });
  await act(async () => food.resolve(first));
  expect(screen.queryByText("Limonlu nohut salatası")).toBeNull();
  expect(screen.getAllByRole("article")).toHaveLength(12);
});

it("retains pages on refresh failure and replaces them with one page on success", async () => {
  const user = userEvent.setup();
  const first = await demo.cards("all");
  const second = await demo.cards("all", first.next_cursor);
  const cards = vi
    .spyOn(api, "cards")
    .mockResolvedValueOnce(first)
    .mockResolvedValueOnce(second)
    .mockRejectedValueOnce(new TypeError())
    .mockResolvedValueOnce(first);
  render(
    <div className="page-scroll">
      <Providers api={demo}>
        <Feed initialFilter="all" />
      </Providers>
    </div>,
  );
  await screen.findByText("Limonlu nohut salatası");
  const area = document.querySelector(".page-scroll")!;
  area.scrollTop = 30;
  area.dispatchEvent(new Event("scroll"));
  await screen.findByText(second.items[0].title);
  const refresh = screen.getByRole("button", { name: "Yenile" });
  await user.click(refresh);
  await screen.findByText("Yenilenemedi. Önceki kartları görüyorsun.");
  expect(screen.getAllByRole("article")).toHaveLength(24);
  expect(area.scrollTop).toBe(30);
  await user.click(refresh);
  expect(cards).toHaveBeenCalledTimes(4);
  expect(screen.getAllByRole("article")).toHaveLength(12);
  expect(area.scrollTop).toBe(0);
});

it("starts over when returning to a previously paginated filter", async () => {
  const user = userEvent.setup();
  const calls = vi.spyOn(api, "cards");
  render(
    <div className="page-scroll">
      <Providers api={demo}>
        <Feed initialFilter="all" />
      </Providers>
    </div>,
  );
  await screen.findByText("Limonlu nohut salatası");
  const area = document.querySelector(".page-scroll")!;
  area.scrollTop = 30;
  area.dispatchEvent(new Event("scroll"));
  await screen.findByText("Kimyonlu mercimek salatası");
  await user.click(screen.getByLabelText("Life Hacks"));
  await user.click(screen.getByLabelText("Tümü"));
  await screen.findByText("Limonlu nohut salatası");
  expect(screen.getAllByRole("article")).toHaveLength(12);
  expect(calls.mock.calls.at(-1)?.slice(0, 2)).toEqual(["all", null]);
});
