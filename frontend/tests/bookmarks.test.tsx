// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { Providers } from "../app/providers";
import { api } from "../lib/api";
import { demo } from "./fixtures/demo";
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
    <Providers>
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
