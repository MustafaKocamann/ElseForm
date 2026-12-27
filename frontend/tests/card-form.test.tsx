// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, it, vi, expect } from "vitest";
import { Providers } from "../app/providers";
import { CardForm } from "../components/cards/CardForm";
import { cardSchema, submission } from "../lib/card-schema";
import { saveDraft, readDraft } from "../lib/card-draft";

const text = {
  category: "food",
  title: "Test",
  difference: "Fark",
  steps: "Adımlar",
  minutes: "",
  materials: " ",
};
const photo = new File(["fake"], "a.png", { type: "image/png" });
const valid = { ...text, photo, photo_equivalent: true };
const form = (
  <Providers session={{ csrf: "csrf", tag: "login" }}>
    <CardForm />
  </Providers>
);
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  sessionStorage.clear();
});
it("disables native submission until login storage was checked", () => {
  expect(renderToStaticMarkup(form)).toMatch(/<fieldset[^>]*disabled/);
});
it.each([
  ["title", 80],
  ["steps", 800],
  ["materials", 300],
  ["difference", 240],
] as const)("counts Unicode in %s", (key, length) => {
  const value = "😀".repeat(length);
  expect(
    cardSchema.safeParse({ ...valid, [key]: " " + value + " " }).success,
  ).toBe(true);
  for (const invalid of [value + "a", "a\0b"])
    expect(cardSchema.safeParse({ ...valid, [key]: invalid }).success).toBe(
      false,
    );
});
it("normalizes minutes and omits empty optional fields", () => {
  const input = submission(cardSchema.parse(valid));
  expect(input).not.toHaveProperty("materials");
  expect(input).not.toHaveProperty("minutes");
  for (const minutes of ["1", "2147483647"])
    expect(submission(cardSchema.parse({ ...valid, minutes })).minutes).toBe(
      +minutes,
    );
  for (const minutes of ["0", "-2", "2147483648", "2.5", "1e2", "a"])
    expect(cardSchema.safeParse({ ...valid, minutes }).success).toBe(false);
});
function setup() {
  saveDraft("login", text);
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL() {
        return "blob:one";
      }
      static revokeObjectURL() {}
    },
  );
  render(form);
  const title = screen.getByLabelText("Başlık");
  const picker = screen.getByLabelText("Fotoğraf");
  const send = screen.getByText("İncelemeye gönder");
  expect(title).toHaveValue("Test");
  fireEvent.change(picker, { target: { files: [photo] } });
  fireEvent.click(screen.getByLabelText("Evet"));
  return { title, picker, send, fetch };
}
it.each([413, 422])("focuses the first server error %i", async (status) => {
  const { fetch, send, picker, title } = setup();
  fetch.mockResolvedValue(
    Response.json(
      { detail: [{ field: "title", code: "invalid" }] },
      { status },
    ),
  );
  fireEvent.click(send);
  await waitFor(() => expect(status === 413 ? picker : title).toHaveFocus());
  expect(title).toHaveValue("Test");
});
it("guards duplicates and preserves normalized retries and conflicts", async () => {
  const { fetch, send, title } = setup();
  fetch
    .mockRejectedValueOnce(new Error())
    .mockResolvedValueOnce(new Response(null, { status: 409 }))
    .mockResolvedValueOnce(Response.json({ status: "pending" }));
  fireEvent.click(send);
  fireEvent.click(send);
  await screen.findByText(/doğrulanamadı/);
  fireEvent.change(title, { target: { value: " Test " } });
  fireEvent.click(send);
  await screen.findByText(/çakıştı/);
  fireEvent.change(title, { target: { value: "Test " } });
  fireEvent.click(send);
  await waitFor(() => expect(send).toBeEnabled());
  expect(fetch).toHaveBeenCalledTimes(2);
  fireEvent.change(title, { target: { value: "Yeni" } });
  fireEvent.click(send);
  await screen.findByText("İncelemede");
  const ids = fetch.mock.calls.map(([, options]) =>
    options.body.get("request_id"),
  );
  expect(ids[0]).toBe(ids[1]);
  expect(ids[1]).not.toBe(ids[2]);
  expect(readDraft("login").draft).toBeNull();
});
it("explains the review and keeps focus on the confirmation if the exit dialog was open", async () => {
  const { fetch, send } = setup();
  const link = document.createElement("a");
  link.href = "/saved";
  document.body.append(link);
  const response = Promise.withResolvers<Response>();
  fetch.mockReturnValue(response.promise);
  fireEvent.click(send);
  await waitFor(() => expect(fetch).toHaveBeenCalledOnce());
  fireEvent.click(link);
  expect(screen.getByRole("dialog")).toBeVisible();
  response.resolve(Response.json({ status: "pending" }));
  const heading = await screen.findByRole("heading", { name: "İncelemede" });
  // The dialog restores focus in a timer after it unmounts.
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(heading).toHaveFocus();
  expect(
    screen.getByText("Kartın incelemede. Onaylanınca Keşfet’te görünecek."),
  ).toBeVisible();
  link.remove();
});
it("keeps text and respects Retry-After", async () => {
  const { fetch, send, title } = setup();
  fetch.mockResolvedValue(
    new Response(null, { status: 503, headers: { "Retry-After": "1" } }),
  );
  fireEvent.click(send);
  await screen.findByText(/biraz bekle/);
  expect(send).toBeDisabled();
  expect(title).toHaveValue("Test");
  await waitFor(() => expect(send).toBeEnabled(), { timeout: 2000 });
});
it("warns when old text survives failed writes and successful submission", async () => {
  const { fetch, send, title } = setup();
  const fail = () => {
    throw new Error();
  };
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(fail);
  const remove = vi
    .spyOn(Storage.prototype, "removeItem")
    .mockImplementation(fail);
  fireEvent.change(title, { target: { value: "Yeni" } });
  expect(screen.getByText(/kaydedilemiyor/)).toBeVisible();
  fetch.mockResolvedValue(Response.json({ status: "pending" }));
  fireEvent.click(send);
  await screen.findByText("İncelemede");
  expect(screen.getByText(/silinemedi/)).toBeVisible();
  remove.mockRestore();
  fireEvent.click(screen.getByText("Eski taslağı tekrar sil"));
  expect(readDraft("login").draft).toBeNull();
});

it("recovers on the next edit after a failed write", () => {
  const { title } = setup();
  vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
    throw new Error();
  });
  fireEvent.change(title, { target: { value: "İlk" } });
  expect(screen.getByText(/kaydedilemiyor/)).toBeVisible();
  fireEvent.change(title, { target: { value: "Son" } });
  expect(screen.queryByText(/kaydedilemiyor/)).toBeNull();
  expect(readDraft("login").draft?.title).toBe("Son");
});
it("keeps a refused submission and distinguishes files with identical names", async () => {
  const { fetch, send, title, picker } = setup();
  fetch
    .mockResolvedValueOnce(new Response(null, { status: 403 }))
    .mockResolvedValueOnce(new Response(null, { status: 409 }))
    .mockResolvedValueOnce(Response.json({ status: "pending" }));
  const minutes = screen.getByLabelText("Tahmini dakika");
  fireEvent.change(minutes, { target: { value: "01" } });
  fireEvent.click(send);
  await screen.findByText(/iznin yok/);
  expect(title).toHaveValue("Test");
  fireEvent.change(minutes, { target: { value: "1" } });
  fireEvent.click(send);
  await screen.findByText(/çakıştı/);
  fireEvent.change(picker, {
    target: { files: [new File(["other"], "a.png")] },
  });
  fireEvent.click(screen.getByLabelText("Evet"));
  fireEvent.click(send);
  await screen.findByText("İncelemede");
  const ids = fetch.mock.calls.map(([, options]) =>
    options.body.get("request_id"),
  );
  expect(ids[0]).toBe(ids[1]);
  expect(ids[1]).not.toBe(ids[2]);
});
it.each([
  ["published", "Yayında"],
  ["rejected", "Reddedildi"],
  ["archived", "Arşivlendi"],
])(
  "confirms a replayed %s card with its real status",
  async (status, label) => {
    const { fetch, send } = setup();
    fetch.mockResolvedValue(Response.json({ status }));
    fireEvent.click(send);
    expect(await screen.findByRole("heading", { name: label })).toHaveFocus();
    expect(screen.getByRole("status")).not.toHaveTextContent(/incelemede/i);
  },
);
it.each([
  ["a refused photo", 422, "Fotoğraf"],
  ["an empty title", 0, "Başlık"],
])(
  "focuses %s even if a frame runs before the form unlocks",
  async (_, status, label) => {
    vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => {
      run(0);
      return 0;
    });
    const { fetch, send, title } = setup();
    if (!status) fireEvent.change(title, { target: { value: "" } });
    fetch.mockResolvedValue(
      Response.json(
        { detail: [{ field: "photo", code: "invalid" }] },
        { status: status || 500 },
      ),
    );
    fireEvent.click(send);
    await waitFor(() => expect(send).toBeDisabled());
    await waitFor(() => expect(send).toBeEnabled());
    expect(screen.getByLabelText(label)).toHaveFocus();
  },
);
