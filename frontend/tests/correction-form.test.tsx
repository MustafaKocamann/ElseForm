// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  act,
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Providers } from "../app/providers";
import { MyCards } from "../components/cards/MyCards";
import { ApiError } from "../lib/api";
import type { AuthorCard, Page, ResubmissionInput } from "../lib/types";
import { demo } from "./fixtures/demo";

const row: AuthorCard = {
  id: 1,
  category: "life_hacks",
  title: "Kart 1",
  difference: "Fark",
  materials: "İp",
  steps: "Adımlar",
  minutes: 5,
  photo: "/api/cards/1/photo",
  photo_alt: "Düğüm çapraz",
  photo_equivalent: false,
  status: "rejected",
  published_at: null,
  submission: 2,
  reason: "Süre eksik",
};
const other = { ...row, id: 2, title: "Kart 2", photo: "/api/cards/2/photo" };
const pending: AuthorCard = {
  ...row,
  status: "pending",
  submission: 3,
  reason: null,
};
const file = new File(["new"], "new.png", { type: "image/png" });
const correct = "Düzeltip yeniden gönder";

beforeEach(() => {
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL() {
        return "blob:new";
      }
      static revokeObjectURL() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

async function setup(items: AuthorCard[] = [row]) {
  const user = userEvent.setup();
  const mine = vi
    .fn<(cursor: string | null) => Promise<Page<AuthorCard>>>()
    .mockResolvedValue({ items, next_cursor: null });
  const resubmit =
    vi.fn<(id: number, input: ResubmissionInput) => Promise<AuthorCard>>();
  render(
    <Providers api={{ ...demo, mine, resubmit }}>
      <a href="/saved">Kaydedilenler</a>
      <MyCards />
    </Providers>,
  );
  const [trigger, second] = await screen.findAllByRole("button", {
    name: new RegExp(correct),
  });
  await user.click(trigger);
  return {
    user,
    mine,
    resubmit,
    second,
    title: await screen.findByLabelText("Başlık"),
    send: screen.getByRole("button", { name: "Yeniden incelemeye gönder" }),
    cancel: screen.getByRole("button", { name: "Vazgeç" }),
  };
}
function stored() {
  return document.querySelector('form img[src*="/api/"]');
}
function unloadBlocked() {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

it("fills the form from the row and keeps the stored photo", async () => {
  const { user, resubmit, title, send } = await setup();
  resubmit.mockResolvedValue({ ...pending, title: "Yeni" });
  expect(screen.getByRole("heading", { name: /Kart 1/ })).toHaveFocus();
  expect(screen.getByText(/Süre eksik/)).toBeVisible();
  expect(screen.getByLabelText("Life Hacks")).toBeChecked();
  expect(title).toHaveValue("Kart 1");
  expect(screen.getByLabelText("Neye ihtiyacın var?")).toHaveValue("İp");
  expect(screen.getByLabelText("Tahmini dakika")).toHaveValue("5");
  expect(screen.getByLabelText("Hayır")).toBeChecked();
  expect(screen.getByLabelText("Fotoğraf açıklaması")).toHaveValue(
    "Düğüm çapraz",
  );
  expect(stored()).toHaveAttribute(
    "src",
    expect.stringMatching(/\/api\/cards\/1\/photo\?v=2$/),
  );
  expect(screen.queryByText("Fotoğrafı kaldır")).toBeNull();
  await user.clear(title);
  await user.type(title, " Yeni ");
  await user.click(screen.getByLabelText("Evet"));
  await user.clear(screen.getByLabelText("Neye ihtiyacın var?"));
  await user.click(send);
  await waitFor(() =>
    expect(screen.getByRole("heading", { name: "Yeni" })).toHaveFocus(),
  );
  expect(resubmit.mock.calls).toEqual([
    [
      1,
      {
        submission: 2,
        category: "life_hacks",
        title: "Yeni",
        difference: "Fark",
        steps: "Adımlar",
        minutes: 5,
        photo_equivalent: true,
        photo_alt: "Düğüm çapraz",
      },
    ],
  ]);
  expect(screen.getByRole("status")).toHaveTextContent(
    "Kart yeniden incelemede",
  );
  expect(screen.getByText("İncelemede")).toBeVisible();
  expect(
    screen.queryByRole("button", { name: new RegExp(correct) }),
  ).toBeNull();
  expect(sessionStorage).toHaveLength(0);
  // The server keeps one address, so the number loads a replaced photo.
  expect(screen.getByRole("article").querySelector("img")).toHaveAttribute(
    "src",
    expect.stringMatching(/\/api\/cards\/1\/photo\?v=3$/),
  );
});

it("clears the declaration for a new photo and restores the stored one", async () => {
  const { user, resubmit, send } = await setup();
  resubmit.mockResolvedValue(pending);
  const picker = screen.getByLabelText("Fotoğrafı değiştir");
  await user.click(screen.getByLabelText("Evet"));
  await user.upload(picker, file);
  expect(stored()).toBeNull();
  expect(screen.getByLabelText("Evet")).not.toBeChecked();
  expect(screen.getByLabelText("Hayır")).not.toBeChecked();
  expect(screen.getByLabelText("Fotoğraf açıklaması")).toHaveValue("");
  await user.click(send);
  await waitFor(() => expect(screen.getByLabelText("Evet")).toHaveFocus());
  expect(resubmit).not.toHaveBeenCalled();
  await user.click(screen.getByText("Fotoğrafı kaldır"));
  expect(stored()).toBeVisible();
  expect(screen.getByLabelText("Hayır")).toBeChecked();
  expect(screen.getByLabelText("Fotoğraf açıklaması")).toHaveValue(
    "Düğüm çapraz",
  );
  await user.upload(picker, file);
  await user.click(screen.getByLabelText("Evet"));
  await user.click(send);
  await screen.findByText("İncelemede");
  const [, input] = resubmit.mock.calls[0];
  expect(input.photo).toBe(file);
  expect(input.photo_equivalent).toBe(true);
  expect(input).not.toHaveProperty("photo_alt");
});

it("corrects an old card without a reason or a photo declaration", async () => {
  const { user, resubmit, send } = await setup([
    { ...row, photo_equivalent: null, photo_alt: null, reason: null },
  ]);
  expect(screen.queryByText(/Ret gerekçesi/)).toBeNull();
  await user.click(send);
  await waitFor(() => expect(screen.getByLabelText("Evet")).toHaveFocus());
  expect(screen.getByLabelText("Evet")).toBeInvalid();
  await user.click(screen.getByLabelText("Hayır"));
  await user.click(send);
  await waitFor(() =>
    expect(screen.getByLabelText("Fotoğraf açıklaması")).toHaveFocus(),
  );
  expect(resubmit).not.toHaveBeenCalled();
});

it.each([
  [
    { ...pending, status: "published", published_at: "2026-12-27T12:00:00Z" },
    "Yayında",
  ],
  [{ ...pending, status: "rejected", reason: "Yeni gerekçe" }, "Reddedildi"],
] as [AuthorCard, string][])(
  "shows the later decision after a lost response",
  async (card, label) => {
    const { user, resubmit, title, send } = await setup();
    resubmit
      .mockRejectedValueOnce(new TypeError("network"))
      .mockResolvedValueOnce(card);
    await user.type(title, "!");
    await user.click(send);
    await screen.findByRole("alert");
    expect(title).toHaveValue("Kart 1!");
    await user.click(send);
    expect(await screen.findByText(label)).toBeVisible();
    expect(resubmit.mock.calls[1]).toEqual(resubmit.mock.calls[0]);
    expect(screen.getByRole("status")).not.toHaveTextContent(/incelemede/);
    expect(screen.getByRole("status")).toHaveTextContent(/yayında|reddedildi/i);
    if (card.reason) expect(screen.getByText(/Yeni gerekçe/)).toBeVisible();
    expect(screen.queryByText(/Süre eksik/)).toBeNull();
  },
);

it.each([409, 404])(
  "keeps but locks the correction after %i and reads the list on exit",
  async (status) => {
    const { user, resubmit, mine, title, send, cancel } = await setup();
    resubmit.mockRejectedValue(new ApiError(status));
    await user.type(title, "!");
    await user.click(send);
    expect(await screen.findByRole("alert")).toHaveTextContent(/incelemede/);
    expect(title).toHaveValue("Kart 1!");
    expect(send).toBeDisabled();
    fireEvent.submit(send.closest("form")!);
    await act(async () => {});
    expect(resubmit).toHaveBeenCalledTimes(1);
    expect(mine).toHaveBeenCalledTimes(1);
    mine.mockResolvedValue({ items: [pending], next_cursor: null });
    await user.click(cancel);
    await user.click(screen.getByText("Değişiklikleri bırak"));
    await screen.findByText("İncelemede");
    expect(mine).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("heading", { name: "Kartlarım" })).toHaveFocus();
  },
);

it.each([403, 413, 422])(
  "reads the list on exit when %i follows a lost response",
  async (status) => {
    const { user, resubmit, mine, title, send, cancel } = await setup();
    resubmit
      .mockRejectedValueOnce(new TypeError("network"))
      .mockRejectedValueOnce(new ApiError(status));
    await user.type(title, "!");
    await user.click(send);
    await screen.findByText(/Gönderim doğrulanamadı/);
    await user.click(send);
    await waitFor(() => expect(resubmit).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(cancel).toBeEnabled());
    mine.mockResolvedValue({ items: [pending], next_cursor: null });
    await user.click(cancel);
    await user.click(await screen.findByText("Değişiklikleri bırak"));
    expect(await screen.findByText("İncelemede")).toBeVisible();
  },
);

it("waits for Retry-After and sends the same correction again", async () => {
  const { user, resubmit, send } = await setup();
  resubmit
    .mockRejectedValueOnce(new ApiError(503, [], 1))
    .mockResolvedValueOnce(pending);
  await user.click(send);
  await screen.findByText(/biraz bekle/);
  expect(send).toBeDisabled();
  await waitFor(() => expect(send).toBeEnabled(), { timeout: 2000 });
  await user.click(send);
  await screen.findByText("İncelemede");
  expect(resubmit.mock.calls[1]).toEqual(resubmit.mock.calls[0]);
});

it.each([
  [new ApiError(422, [{ field: "steps", code: "too_long" }]), "Nasıl yaptın?"],
  [new ApiError(413), "Fotoğrafı değiştir"],
] as const)("focuses the refused field after %s", async (error, label) => {
  // A frame may run before the finished submission unlocks the fields.
  vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => {
    run(0);
    return 0;
  });
  const { user, resubmit, send } = await setup();
  resubmit.mockRejectedValue(error);
  await user.click(send);
  await waitFor(() => expect(screen.getByLabelText(label)).toHaveFocus());
  expect(screen.getByLabelText(label)).toBeInvalid();
  expect(send).toBeEnabled();
});

it("closes an unchanged correction without asking or reading again", async () => {
  const { user, mine, cancel } = await setup();
  expect(unloadBlocked()).toBe(false);
  await user.click(cancel);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.queryByLabelText("Başlık")).toBeNull();
  expect(screen.getByRole("heading", { name: "Kart 1" })).toHaveFocus();
  expect(mine).toHaveBeenCalledTimes(1);
});

it("keeps changes and focus when an exit is cancelled", async () => {
  const { user, title, cancel } = await setup();
  await user.type(title, "!");
  expect(unloadBlocked()).toBe(true);
  const link = screen.getByRole("link", { name: "Kaydedilenler" });
  for (const target of [cancel, link]) {
    const click = createEvent.click(target);
    fireEvent(target, click);
    if (target === link) expect(click.defaultPrevented).toBe(true);
    const dialog = await screen.findByRole("dialog");
    const [stay] = within(dialog).getAllByRole("button", {
      name: /devam|bırak/,
    });
    await user.click(stay);
    await waitFor(() => expect(target).toHaveFocus());
    expect(title).toHaveValue("Kart 1!");
  }
  await user.type(title, "{Backspace}");
  expect(unloadBlocked()).toBe(false);
});

it("asks before another row replaces an edited correction", async () => {
  const { user, title, second } = await setup([row, other]);
  await user.type(title, "!");
  await user.click(second);
  await user.click(await screen.findByText("Yazmaya devam et"));
  await waitFor(() => expect(second).toHaveFocus());
  expect(title).toHaveValue("Kart 1!");
  await user.click(second);
  await user.click(await screen.findByText("Değişiklikleri bırak"));
  await waitFor(() =>
    expect(screen.getByRole("heading", { name: /Kart 2/ })).toHaveFocus(),
  );
  expect(screen.getAllByLabelText("Başlık")).toHaveLength(1);
  expect(screen.getByLabelText("Başlık")).toHaveValue("Kart 2");
});

it("closes without a warning when the session ends", async () => {
  const replace = vi.fn();
  vi.stubGlobal("location", { replace, href: "http://localhost/" });
  vi.stubGlobal("fetch", async () => new Response(null, { status: 401 }));
  const user = userEvent.setup();
  render(
    <Providers
      session={{
        tag: "tag",
        csrf: "csrf",
        key: ["mine"],
        value: {
          pages: [{ items: [row], next_cursor: null }],
          pageParams: [null],
        },
        updatedAt: Date.now(),
      }}
    >
      <MyCards />
    </Providers>,
  );
  await user.click(screen.getByRole("button", { name: new RegExp(correct) }));
  await user.type(screen.getByLabelText("Başlık"), "!");
  expect(unloadBlocked()).toBe(true);
  await user.click(screen.getByText("Yeniden incelemeye gönder"));
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/invite"));
  expect(screen.queryByLabelText("Başlık")).toBeNull();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(unloadBlocked()).toBe(false);
});
