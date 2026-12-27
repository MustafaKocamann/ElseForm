// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { Providers } from "../app/providers";
import { CardDetail } from "../components/cards/CardDetail";
import { Feed } from "../components/cards/Feed";
import { SavedList } from "../components/cards/SavedList";
import { queryClient } from "../lib/query-client";
import {
  hideArchived,
  refreshDetail,
  removeInaccessible,
  syncSaved,
  visiblePage,
  ApiContext,
} from "../lib/queries";
import { QueryClientProvider } from "@tanstack/react-query";
import { ApiError, createApi } from "../lib/api";
import { demo } from "./fixtures/demo";
import type { Trial, Page } from "../lib/types";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});
const lost = "İçerik artık erişilebilir değil";

it("keeps a newer bookmark intent during conflict verification", async () => {
  const { api, user, send, card } = await open();
  const check = Promise.withResolvers<typeof card>();
  const save = Promise.withResolvers<{ is_saved: boolean }>();
  api.submit.mockRejectedValueOnce(new ApiError(409));
  api.detail.mockReturnValueOnce(check.promise);
  api.bookmark.mockReturnValueOnce(save.promise);
  await user.click(send);
  await user.click(screen.getByRole("button", { name: /Kaydet —/ }));
  await act(async () => check.resolve({ ...card, is_saved: false }));
  await screen.findByText(/çakış/i);
  expect(screen.getByRole("button", { name: /kayıttan çıkar/ })).toBeVisible();
  await act(async () => save.resolve({ is_saved: true }));
  expect(api.bookmark).toHaveBeenCalledTimes(1);
});

it("keeps the same key after a 503 but never auto resubmits", async () => {
  const { api, user, send, note } = await open();
  api.submit.mockRejectedValue(new ApiError(503));
  await user.click(send);
  expect(api.submit).toHaveBeenCalledTimes(1);
  expect(note).toHaveValue("Kendi notum");
  await user.click(send);
  expect(api.submit.mock.calls[0]).toEqual(api.submit.mock.calls[1]);
});

it("allows the next filter to finish while removing a denied bookmark", async () => {
  const user = userEvent.setup();
  const page = await demo.cards("all");
  const late = Promise.withResolvers<typeof page>();
  const save = Promise.withResolvers<{ is_saved: boolean }>();
  const api = {
    ...demo,
    cards: vi
      .fn(demo.cards)
      .mockResolvedValueOnce(page)
      .mockReturnValueOnce(late.promise),
    bookmark: () => save.promise,
  };
  render(
    <Providers api={api}>
      <Feed initialFilter="all" />
    </Providers>,
  );
  await user.click(
    await screen.findByRole("button", {
      name: "Kaydet — " + page.items[0].title,
    }),
  );
  await user.click(screen.getByLabelText("Food"));
  await act(async () => save.reject(new ApiError(404)));
  await act(async () => late.resolve(await demo.cards("food")));
  await waitFor(() => expect(screen.getAllByRole("article")).toHaveLength(11));
  expect(screen.queryByText(page.items[0].title)).toBeNull();
});
it("synchronizes a rejected removal with the actual saved page", async () => {
  const card = await demo.detail(37);
  const user = userEvent.setup();
  const api = {
    ...demo,
    saved: async () => ({
      items: [{ ...card, is_saved: true }],
      next_cursor: null,
    }),
    bookmark: async () => {
      throw new ApiError(403);
    },
  };
  render(
    <Providers api={api}>
      <SavedList />
    </Providers>,
  );
  await user.click(
    await screen.findByRole("button", { name: /kayıttan çıkar/ }),
  );
  await screen.findByText("Henüz kart kaydetmedin");
});
it("refreshes a dialog and idle bookmark after a conflict", async () => {
  const user = userEvent.setup();
  const card = await demo.detail(37);
  const api = {
    ...demo,
    detail: vi
      .fn(demo.detail)
      .mockResolvedValueOnce(card)
      .mockResolvedValueOnce({ ...card, title: "Yeni başlık", is_saved: true }),
    submit: async () => {
      throw new ApiError(409);
    },
  };
  render(
    <Providers api={api}>
      <Feed initialFilter="all" />
    </Providers>,
  );
  await user.click(await screen.findByRole("link", { name: card.title }));
  await user.click(await screen.findByRole("button", { name: "Denedim" }));
  await user.click(screen.getAllByRole("radio")[0]);
  await user.type(screen.getByLabelText("Kısa not"), "Güzel");
  await user.click(screen.getByText("Sonucu paylaş"));
  await screen.findByRole("dialog", { name: "Yeni başlık" });
  expect(screen.getByRole("button", { name: /kayıttan çıkar/ })).toBeVisible();
});

it("removes one id across cached pages, ignores late reads and preserves cursors", async () => {
  const client = queryClient();
  const detail = await demo.detail(37);
  const page = await demo.cards("all");
  const lists = [["cards", "all"], ["cards", "food"], ["saved"]];
  const old = { pages: [page, page], pageParams: [null, "next"] };
  for (const key of lists) client.setQueryData(key, old);
  client.setQueryData(["card", 37], detail);
  client.setQueryData(["bookmark", 37], { saved: true });
  const late = Promise.withResolvers<typeof old>();
  const read = client
    .fetchQuery({
      queryKey: ["saved"],
      queryFn: () => late.promise,
      staleTime: 0,
    })
    .catch(() => null);
  removeInaccessible(client, 37, new ApiError(403));
  late.resolve(old);
  await read;
  expect(client.getQueryData(["card", 37])).toBeUndefined();
  expect(client.getQueryData(["bookmark", 37])).toBeUndefined();
  const expected = {
    ...page,
    items: page.items.filter((item) => item.id !== 37),
  };
  expect(expected.items).toHaveLength(11);
  expect(visiblePage(client, page)).toEqual(expected);
  for (const key of lists)
    expect(client.getQueryData(key)).toEqual({
      ...old,
      pages: [expected, expected],
    });
});

it("does not restore a lost card through a manual refresh or queued bookmark", async () => {
  const client = queryClient();
  const user = userEvent.setup();
  const page = await demo.cards("all");
  const late = Promise.withResolvers<typeof page>();
  const save = Promise.withResolvers<{ is_saved: boolean }>();
  const api = {
    ...demo,
    cards: vi
      .fn(demo.cards)
      .mockResolvedValueOnce(page)
      .mockReturnValueOnce(late.promise),
    bookmark: vi.fn(demo.bookmark).mockReturnValueOnce(save.promise),
  };
  render(
    <QueryClientProvider client={client}>
      <ApiContext value={api}>
        <Feed initialFilter="all" />
      </ApiContext>
    </QueryClientProvider>,
  );
  const title = page.items[0].title;
  const button = await screen.findByRole("button", {
    name: "Kaydet — " + title,
  });
  await user.click(screen.getByText("Yenile"));
  await user.click(button);
  await user.click(button);
  await act(async () => {
    removeInaccessible(client, 37, new ApiError(404));
  });
  await waitFor(() => expect(screen.queryByText(title)).toBeNull());
  await act(async () => {
    late.resolve(page);
    save.resolve({ is_saved: true });
  });
  expect(api.bookmark).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(title)).toBeNull();
  expect(client.getQueryData(["bookmark", 37])).toBeUndefined();
  expect(screen.getAllByRole("article")).toHaveLength(11);
});

it("does not restore content after submission resolves after a history denial", async () => {
  const { api, user, send, card } = await open();
  const late = Promise.withResolvers<Trial>();
  api.submit.mockReturnValueOnce(late.promise);
  await user.click(send);
  api.trials.mockRejectedValueOnce(new ApiError(403));
  await user.click(screen.getByText("Daha fazla deneme göster"));
  await screen.findByText(lost);
  await act(async () => late.resolve(card.trials.items[0]));
  expect(screen.queryByText(card.trials.items[0].note)).toBeNull();
  expect(screen.getByLabelText("Kısa not")).toHaveValue("Kendi notum");
});

it("checks bookmark access on 403 and clears it on a secondary 404", async () => {
  const { api, user, card } = await open();
  const button = screen.getByRole("button", { name: /Kaydet/ });
  api.bookmark
    .mockRejectedValueOnce(new ApiError(403))
    .mockRejectedValueOnce(new TypeError());
  await user.click(button);
  await screen.findByText("Kayıt değişikliği reddedildi.");
  expect(screen.getByText(card.title)).toBeVisible();
  expect(api.detail).toHaveBeenCalledTimes(2);
  api.detail.mockRejectedValueOnce(new ApiError(404));
  await user.click(button);
  await screen.findByText(lost);
});

it("focuses the first invalid control when both trial fields fail", async () => {
  const { api, user, send, note } = await open();
  api.submit.mockRejectedValueOnce(
    new ApiError(422, [
      { field: "note", code: "invalid" },
      { field: "outcome", code: "invalid" },
    ]),
  );
  await user.click(send);
  expect(screen.getAllByRole("radio")[0]).toHaveFocus();
  expect(screen.getAllByRole("radio")[0]).toBeInvalid();
  expect(note).toBeInvalid();
  expect(note).toHaveValue("Kendi notum");
});
async function open() {
  const user = userEvent.setup();
  const card = await demo.detail(37);
  const api = {
    ...demo,
    detail: vi.fn(demo.detail),
    submit: vi.fn(demo.submit),
    bookmark: vi.fn(demo.bookmark),
    trials: vi.fn(demo.trials),
  };
  render(
    <Providers api={api}>
      <CardDetail id={37} />
    </Providers>,
  );
  await screen.findByText(card.title);
  await user.click(
    screen.getByRole("button", { name: /Denedim|Tekrar denedim/ }),
  );
  await user.click(screen.getAllByRole("radio")[0]);
  const note = screen.getByLabelText("Kısa not");
  await user.type(note, "Kendi notum");
  return { api, user, card, note, send: screen.getByText("Sonucu paylaş") };
}
it.each(["bookmark", "trials", "submit"] as const)(
  "clears the detail on %s 404 but retains only the draft",
  async (op) => {
    const { api, user, card, send } = await open();
    api[op].mockRejectedValueOnce(new ApiError(404));
    await user.click(
      op === "bookmark"
        ? screen.getByRole("button", { name: /Kaydet/ })
        : op === "trials"
          ? screen.getByText("Daha fazla deneme göster")
          : send,
    );
    await screen.findByText(lost);
    expect(screen.queryByText(card.title)).toBeNull();
    expect(screen.queryByText(card.trials.items[0].note)).toBeNull();
    expect(document.querySelector("img")).toBeNull();
    expect(screen.queryByText("Sonucu paylaş")).toBeNull();
    expect(screen.getByLabelText("Kısa not")).toHaveValue("Kendi notum");
    expect(screen.getByLabelText("Kısa not")).toHaveAttribute("readonly");
  },
);
it.each([200, 404, 503])(
  "checks a conflict once and handles a %i detail response",
  async (status) => {
    const { api, user, send, note } = await open();
    api.submit.mockRejectedValueOnce(new ApiError(409));
    if (status !== 200) api.detail.mockRejectedValueOnce(new ApiError(status));
    await user.click(send);
    await waitFor(() => expect(api.detail).toHaveBeenCalledTimes(2));
    expect(api.submit).toHaveBeenCalledTimes(1);
    if (status === 404) {
      await screen.findByText(lost);
      return;
    }
    expect(await screen.findByText(/çakış/i)).toBeVisible();
    if (status === 503)
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Kartın güncel durumu doğrulanamadı",
      );
    expect(send).toBeDisabled();
    await user.type(note, "!");
    api.submit.mockRejectedValueOnce(new TypeError());
    await user.click(send);
    expect(api.submit.mock.calls[1][1].request_id).not.toBe(
      api.submit.mock.calls[0][1].request_id,
    );
  },
);
it.each([200, 403, 404])(
  "checks write refusal against detail %i",
  async (status) => {
    const { api, user, send, card } = await open();
    api.submit.mockRejectedValueOnce(new ApiError(403));
    if (status !== 200) api.detail.mockRejectedValueOnce(new ApiError(status));
    await user.click(send);
    await waitFor(() => expect(api.detail).toHaveBeenCalledTimes(2));
    if (status === 200) {
      expect(screen.getByText(card.title)).toBeVisible();
      expect(screen.getByRole("alert")).toHaveTextContent("reddedildi");
    } else await screen.findByText(lost);
  },
);
it("maps only safe 422 codes to fields", async () => {
  const { api, user, send, note } = await open();
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(
        Response.json(
          { detail: [{ field: "note", code: "too_long" }] },
          { status: 422 },
        ),
      )
      .mockResolvedValueOnce(
        Response.json(
          { detail: [{ field: "note", code: "raw-message" }] },
          { status: 422 },
        ),
      ),
  );
  api.submit.mockImplementation(createApi("test", vi.fn()).submit);
  await user.click(send);
  expect(note).toBeInvalid();
  expect(note).toHaveFocus();
  expect(note).toHaveAccessibleDescription(/500/);
  await user.click(send);
  expect(screen.getByRole("alert")).toHaveTextContent("doğrulanamadı");
  expect(screen.queryByText(/raw-message/)).toBeNull();
});
it("releases a pending upload on access loss and ignores a late success", async () => {
  const { api, user, send, card } = await open();
  const revoke = vi.fn();
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = () => "blob:test";
      static revokeObjectURL = revoke;
    },
  );
  const late = Promise.withResolvers<Trial>();
  api.submit.mockReturnValueOnce(late.promise);
  await user.upload(
    screen.getByLabelText("Fotoğraf"),
    new File(["photo"], "1.png", { type: "image/png" }),
  );
  await user.click(screen.getByLabelText("Evet"));
  await user.click(send);
  expect(api.submit).toHaveBeenCalledOnce();
  api.trials.mockRejectedValueOnce(new ApiError(404));
  await user.click(screen.getByText("Daha fazla deneme göster"));
  await screen.findByText(lost);
  expect(revoke).toHaveBeenCalledWith("blob:test");
  await act(async () =>
    late.resolve({ ...card.trials.items[0], note: "Geç paylaşım" }),
  );
  expect(screen.queryByText("Geç paylaşım")).toBeNull();
  expect(screen.getByLabelText("Kısa not")).toHaveValue("Kendi notum");
  expect(screen.queryByLabelText("Fotoğraf")).toBeNull();
});
it("ignores late history after access loss", async () => {
  const { api, user, send } = await open();
  const late = Promise.withResolvers<Page<Trial>>();
  api.trials.mockReturnValueOnce(late.promise);
  await user.click(screen.getByText("Daha fazla deneme göster"));
  api.submit.mockRejectedValueOnce(new ApiError(404));
  await user.click(send);
  await screen.findByText(lost);
  await act(async () =>
    late.resolve({
      items: [
        {
          id: 4,
          note: "Geç metin",
          outcome: "mixed",
          author: "Test",
          is_owner: false,
          photo: null,
          photo_alt: null,
          photo_equivalent: null,
        },
      ],
      next_cursor: null,
    }),
  );
  expect(screen.queryByText("Geç metin")).toBeNull();
});

it("keeps an archived card out of open lists and ignores late responses", async () => {
  const client = queryClient();
  const detail = await demo.detail(37);
  const page = await demo.cards("all");
  const lists = [["cards", "all"], ["cards", "food"], ["saved"]];
  for (const key of lists)
    client.setQueryData(key, { pages: [page], pageParams: [null] });
  client.setQueryData(["card", 37], detail);
  const late = Promise.withResolvers<{
    pages: (typeof page)[];
    pageParams: null[];
  }>();
  const read = client
    .fetchQuery({ queryKey: ["saved"], queryFn: () => late.promise })
    .catch(() => undefined);
  hideArchived(client, 37);
  late.resolve({ pages: [page], pageParams: [null] });
  await read;
  syncSaved(client, detail, true);
  refreshDetail(client, { ...detail, is_saved: true }, undefined);
  for (const key of lists) {
    const ids = client
      .getQueryData<{ pages: (typeof page)[] }>(key)!
      .pages.flatMap(({ items }) => items.map(({ id }) => id));
    expect(ids).toHaveLength(page.items.length - 1);
    expect(ids).not.toContain(37);
  }
  expect(visiblePage(client, page).items).toHaveLength(page.items.length - 1);
  // The card stays readable, unlike an inaccessible one.
  expect(client.getQueryData(["card", 37])).toMatchObject({
    title: detail.title,
    status: "archived",
  });
});
