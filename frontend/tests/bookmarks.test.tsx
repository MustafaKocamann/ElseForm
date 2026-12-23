// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { Providers } from "../app/providers";
import { demo } from "./fixtures/demo";
import { SavedList } from "../components/cards/SavedList";
const api = demo;
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

import { BookmarkButton } from "../components/cards/BookmarkButton";
it("shows the last intent immediately and serializes updates per card across two views", async () => {
  const user = userEvent.setup();
  const card = (await demo.cards("food")).items[0];
  const first = Promise.withResolvers<{ is_saved: boolean }>();
  const save = vi
    .spyOn(api, "bookmark")
    .mockReturnValueOnce(first.promise)
    .mockResolvedValueOnce({ is_saved: false });
  const view = <BookmarkButton card={card} announce={() => {}} />;
  render(
    <Providers api={demo}>
      {view}
      {view}
    </Providers>,
  );
  await user.click(
    screen.getAllByRole("button", { name: /Kaydet — Limonlu/ })[0],
  );
  expect(
    screen.getAllByRole("button", { name: /Kaydedildi, kayıttan çıkar/ }),
  ).toHaveLength(2);
  await user.click(screen.getAllByRole("button")[1]);
  expect(save).toHaveBeenCalledTimes(1);
  expect(
    screen.getAllByRole("button", { name: /Kaydet — Limonlu/ }),
  ).toHaveLength(2);
  await act(async () => first.resolve({ is_saved: true }));
  expect(save).toHaveBeenCalledTimes(2);
  expect(save).toHaveBeenLastCalledWith(card.id, false);
});

it("applies the latest intent even when a lost response needs a detail check", async () => {
  const user = userEvent.setup();
  const detail = await demo.detail(37);
  const check = Promise.withResolvers<typeof detail>();
  const save = vi
    .spyOn(api, "bookmark")
    .mockRejectedValueOnce(new TypeError())
    .mockResolvedValueOnce({ is_saved: false });
  vi.spyOn(api, "detail").mockReturnValueOnce(check.promise);
  render(
    <Providers api={demo}>
      <BookmarkButton card={detail} announce={() => {}} />
    </Providers>,
  );
  await user.click(screen.getByRole("button"));
  await user.click(screen.getByRole("button"));
  await act(async () => check.resolve({ ...detail, is_saved: true }));
  expect(save).toHaveBeenLastCalledWith(detail.id, false);
  expect(screen.getByRole("button")).toHaveAccessibleName(/Kaydet —/);
});

it("restores a removed card if saved again before leaving its dialog", async () => {
  const user = userEvent.setup();
  const card = await demo.detail(37);
  vi.spyOn(api, "saved").mockResolvedValue({
    items: [{ ...card, is_saved: true }],
    next_cursor: null,
  });
  vi.spyOn(api, "bookmark")
    .mockResolvedValueOnce({ is_saved: false })
    .mockResolvedValueOnce({ is_saved: true });
  render(
    <Providers api={demo}>
      <SavedList />
    </Providers>,
  );
  await user.click(await screen.findByRole("link", { name: card.title }));
  await user.click(
    await screen.findByRole("button", { name: /kayıttan çıkar/ }),
  );
  await user.click(await screen.findByRole("button", { name: /Kaydet —/ }));
  await user.keyboard("{Escape}");
  expect(await screen.findByRole("link", { name: card.title })).toBeVisible();
});

import { queryClient } from "../lib/query-client";
import { refreshDetail } from "../lib/queries";
it("refreshes descriptions in both public caches without touching author rows", async () => {
  const client = queryClient();
  const detail = await demo.detail(37);
  const page = {
    pages: [{ items: [detail], next_cursor: null }],
    pageParams: [null],
  };
  client.setQueryData(["cards", "all"], page);
  client.setQueryData(["saved"], page);
  const mine = {
    pages: [{ items: [{ id: 37, status: "pending" }] }],
    pageParams: [null],
  };
  client.setQueryData(["mine"], mine);
  const metadata = { photo_alt: "a", photo_equivalent: false };
  refreshDetail(client, { ...detail, ...metadata, is_saved: true }, undefined);
  for (const key of [["cards", "all"], ["saved"]])
    expect(client.getQueryData(key)).toMatchObject({
      pages: [{ items: [metadata] }],
    });
  expect(client.getQueryData(["mine"])).toEqual(mine);
});
