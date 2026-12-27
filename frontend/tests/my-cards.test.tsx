// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, it, vi, expect } from "vitest";
import { Providers } from "../app/providers";
import { MyCards } from "../components/cards/MyCards";
import { demo } from "./fixtures/demo";
import { ApiError } from "../lib/api";
import type { AuthorCard, Page } from "../lib/types";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("distinguishes a failed first read from empty", async () => {
  const mine = vi
    .fn()
    .mockRejectedValueOnce(new ApiError(503))
    .mockResolvedValueOnce({ items: [], next_cursor: null });
  render(
    <Providers api={{ ...demo, mine }}>
      <MyCards />
    </Providers>,
  );
  const retry = await screen.findByText("Tekrar dene");
  expect(screen.queryByText(/Henüz/)).toBeNull();
  fireEvent.click(retry);
  await screen.findByText(/Henüz/);
});
it("hydrates once and keeps pending content through a failed cursor read", async () => {
  const row = {
    ...(await demo.detail(37)),
    status: "pending",
    published_at: null,
  };
  const page = { items: [row], next_cursor: "a/b" };
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(
      Response.json({
        items: [{ ...row, title: "Published", status: "published", id: 41 }],
        next_cursor: null,
      }),
    );
  vi.stubGlobal("fetch", fetch);
  render(
    <Providers
      session={{
        tag: "tag",
        csrf: "csrf",
        key: ["mine"],
        value: { pages: [page], pageParams: [null] },
        updatedAt: Date.now(),
      }}
    >
      <MyCards />
    </Providers>,
  );
  expect(fetch).not.toHaveBeenCalled();
  expect(screen.queryByRole("link")).toBeNull();
  expect(screen.getAllByRole("button")).toHaveLength(1);
  fireEvent.click(screen.getByText("Daha fazla göster"));
  const retry = await screen.findByText("Tekrar dene");
  expect(screen.getByText(row.title)).toBeVisible();
  fireEvent.click(retry);
  expect(await screen.findByRole("link")).toHaveAttribute("href", "/cards/41");
  expect(fetch.mock.calls.map(([url]) => url)).toEqual([
    "/api/me/cards?cursor=a%2Fb",
    "/api/me/cards?cursor=a%2Fb",
  ]);
});

const base: AuthorCard = {
  id: 1,
  category: "food",
  title: "Kart 1",
  difference: "Fark",
  materials: null,
  steps: "Adımlar",
  minutes: null,
  photo: "/api/cards/1/photo",
  photo_alt: null,
  photo_equivalent: true,
  status: "published",
  published_at: "2026-12-27T12:00:00Z",
  submission: 1,
  reason: null,
};
function setup(
  items: AuthorCard[],
  archive: (id: number) => Promise<AuthorCard>,
  next_cursor: string | null = null,
) {
  const user = userEvent.setup();
  const mine = vi
    .fn<(cursor: string | null) => Promise<Page<AuthorCard>>>()
    .mockResolvedValueOnce({ items, next_cursor });
  const calls = vi.fn(archive);
  render(
    <Providers api={{ ...demo, mine, archive: calls }}>
      <MyCards />
    </Providers>,
  );
  async function open(title = "Kart 1") {
    const row = (await screen.findByRole("heading", { name: title })).closest(
      "article",
    )!;
    const trigger = within(row).getByRole("button", { name: /Arşivle/ });
    await user.click(trigger);
    const dialog = await screen.findByRole("dialog");
    return {
      trigger,
      dialog,
      confirm: within(dialog).getByRole("button", { name: "Arşivle" }),
    };
  }
  return { user, mine, archive: calls, open };
}
const archived = async () => ({ ...base, status: "archived" as const });

it("labels each status, links only readable cards and reloads replaced photos", async () => {
  setup(
    [
      { ...base, id: 1, title: "A", status: "pending", published_at: null },
      { ...base, id: 2, title: "B" },
      {
        ...base,
        id: 3,
        title: "C",
        status: "rejected",
        published_at: null,
        submission: 2,
        reason: "Adımlar eksik",
      },
      { ...base, id: 4, title: "D", status: "archived" },
      {
        ...base,
        id: 5,
        title: "E",
        status: "archived",
        published_at: null,
      },
    ],
    archived,
  );
  await screen.findByRole("heading", { name: "A" });
  const rows = screen.getAllByRole("article");
  const labels = [
    "İncelemede",
    "Yayında",
    "Reddedildi",
    "Arşivlendi",
    "Arşivlendi",
  ];
  labels.forEach((label, index) =>
    expect(within(rows[index]).getByText(label)).toBeVisible(),
  );
  expect(
    screen.getAllByRole("link").map((link) => link.getAttribute("href")),
  ).toEqual(["/cards/2", "/cards/4"]);
  expect(within(rows[2]).getByText(/Adımlar eksik/)).toBeVisible();
  expect(
    screen.getAllByRole("button").map((button) => button.closest("article")),
  ).toEqual([rows[1], rows[2]]);
  expect(rows[2].querySelector("img")).toHaveAttribute(
    "src",
    expect.stringMatching(/\/api\/cards\/1\/photo\?v=2$/),
  );
});

it("offers cancel first and returns focus without archiving", async () => {
  const { user, open, archive } = setup([base], archived);
  const { trigger, dialog } = await open();
  const [cancel] = within(dialog).getAllByRole("button", {
    name: /Vazgeç|Arşivle/,
  });
  expect(cancel).toHaveAccessibleName("Vazgeç");
  await user.click(cancel);
  await waitFor(() => expect(trigger).toHaveFocus());
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(archive).not.toHaveBeenCalled();
});

it("archives once, announces it and focuses the updated row", async () => {
  const response = Promise.withResolvers<AuthorCard>();
  const { user, open, archive } = setup([base], () => response.promise);
  const { confirm } = await open();
  await user.click(confirm);
  await user.click(confirm);
  await user.keyboard("{Escape}");
  expect(screen.getByRole("dialog")).toBeVisible();
  expect(archive.mock.calls).toEqual([[1]]);
  await act(async () => response.resolve(await archived()));
  await waitFor(() =>
    expect(screen.getByRole("heading", { name: "Kart 1" })).toHaveFocus(),
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("status")).toHaveTextContent("Kart arşivlendi");
  expect(screen.getByText("Arşivlendi")).toBeVisible();
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.getByRole("link")).toHaveAttribute("href", "/cards/1");
});

it("does not let a late page restore an archived row", async () => {
  const { user, mine, open } = setup([base], archived, "next");
  const late = Promise.withResolvers<Page<AuthorCard>>();
  const second = { ...base, id: 2, title: "Kart 2" };
  mine
    .mockReturnValueOnce(late.promise)
    .mockResolvedValueOnce({ items: [second], next_cursor: null });
  const { dialog, confirm } = await open();
  await user.click(within(dialog).getByRole("button", { name: "Vazgeç" }));
  await user.click(screen.getByText("Daha fazla göster"));
  await user.click((await open()).confirm);
  expect(confirm).not.toBeInTheDocument();
  await screen.findByText("Arşivlendi");
  await act(async () => late.resolve({ items: [second], next_cursor: null }));
  expect(screen.getByText("Arşivlendi")).toBeVisible();
  await user.click(screen.getByText("Daha fazla göster"));
  await screen.findByRole("heading", { name: "Kart 2" });
  expect(screen.getByText("Arşivlendi")).toBeVisible();
});

it.each([new ApiError(403), new ApiError(503), new TypeError("network")])(
  "keeps the archive dialog after %s and accepts another try",
  async (error) => {
    const { user, open, archive, mine } = setup([base], archived);
    archive.mockRejectedValueOnce(error);
    const { dialog, confirm } = await open();
    await user.click(confirm);
    expect(await within(dialog).findByRole("alert")).not.toBeEmptyDOMElement();
    expect(mine).toHaveBeenCalledTimes(1);
    await user.click(confirm);
    await screen.findByText("Arşivlendi");
    expect(archive).toHaveBeenCalledTimes(2);
  },
);

it("clears an old archive error when the dialog opens again", async () => {
  const { user, open, archive } = setup([base], archived);
  archive.mockRejectedValueOnce(new ApiError(503));
  const { dialog, confirm } = await open();
  await user.click(confirm);
  await within(dialog).findByRole("alert");
  await user.click(within(dialog).getByRole("button", { name: "Vazgeç" }));
  const again = await open();
  expect(within(again.dialog).queryByRole("alert")).toBeNull();
});

it("reads the list again once after an archive conflict", async () => {
  const { user, open, archive, mine } = setup([base], archived);
  archive.mockRejectedValueOnce(new ApiError(409));
  mine.mockResolvedValueOnce({
    items: [{ ...base, title: "Güncel" }],
    next_cursor: null,
  });
  const { dialog, confirm } = await open();
  await user.click(confirm);
  await within(dialog).findByRole("alert");
  await screen.findByText("Güncel");
  expect(dialog).toBeVisible();
  expect(mine).toHaveBeenCalledTimes(2);
});

it("retries a failed list check instead of loading the next page", async () => {
  const { user, open, archive, mine } = setup([base], archived, "next");
  archive.mockRejectedValueOnce(new ApiError(409));
  mine.mockRejectedValueOnce(new ApiError(503)).mockResolvedValueOnce({
    items: [{ ...base, title: "Güncel" }],
    next_cursor: null,
  });
  const { dialog, confirm } = await open();
  await user.click(confirm);
  await within(dialog).findByRole("alert");
  await user.click(within(dialog).getByRole("button", { name: "Vazgeç" }));
  await user.click(await screen.findByText("Tekrar dene"));
  await screen.findByText("Güncel");
  expect(mine.mock.calls).toEqual([[null], [null], [null]]);
});

it("announces an archived card after an earlier page failed", async () => {
  const { user, open, mine } = setup([base], archived, "next");
  mine.mockRejectedValueOnce(new ApiError(503));
  await user.click(await screen.findByText("Daha fazla göster"));
  await screen.findByText("Tekrar dene");
  await user.click((await open()).confirm);
  await screen.findByText("Arşivlendi");
  expect(screen.getByRole("status")).toHaveTextContent("Kart arşivlendi");
  expect(screen.getByText("Daha fazla göster")).toBeVisible();
});

it("removes a row that is no longer available", async () => {
  const { user, open, archive } = setup(
    [base, { ...base, id: 2, title: "Kart 2" }],
    archived,
  );
  archive.mockRejectedValueOnce(new ApiError(404));
  await user.click((await open()).confirm);
  await waitFor(() =>
    expect(screen.getByRole("heading", { name: "Kartlarım" })).toHaveFocus(),
  );
  expect(screen.queryByText("Kart 1")).toBeNull();
  expect(screen.getByText("Kart 2")).toBeVisible();
  expect(screen.getByRole("status")).toHaveTextContent(
    "İçerik artık erişilebilir değil",
  );
});
