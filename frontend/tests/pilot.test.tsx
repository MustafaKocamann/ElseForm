// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Providers } from "../app/providers";
import { InviteGate } from "../components/auth/InviteGate";
import { CardDetail } from "../components/cards/CardDetail";
import { Feed } from "../components/cards/Feed";
import { ApiError } from "../lib/api";
import { usePilotView } from "../lib/pilot";
import { demo } from "./fixtures/demo";

let visibility: DocumentVisibilityState;
beforeEach(() => {
  visibility = "visible";
  vi.spyOn(Document.prototype, "visibilityState", "get").mockImplementation(
    () => visibility,
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  history.replaceState(null, "", "/");
});

function show(state: DocumentVisibilityState) {
  visibility = state;
  fireEvent(document, new Event("visibilitychange"));
}
/** Lets every settled request run its follow-up. */
const settle = () => act(() => new Promise((done) => setTimeout(done)));

function member(count_view = true) {
  return {
    ...demo,
    detail: vi.fn(async (id: number) => ({
      ...(await demo.detail(id)),
      count_view,
    })),
    view: vi.fn(demo.view),
  };
}
async function open(api = member()) {
  const card = await demo.detail(37);
  const page = render(
    <Providers api={api}>
      <CardDetail id={37} />
    </Providers>,
  );
  await screen.findByText(card.title);
  await settle();
  return { api, card, page };
}

it("records an opening in a visible tab once", async () => {
  const { api } = await open();
  show("hidden");
  show("visible");
  await settle();
  expect(api.view.mock.calls).toEqual([[37]]);
});

it("sends nothing when the opening does not count", async () => {
  const { api } = await open(member(false));
  show("visible");
  expect(api.view).not.toHaveBeenCalled();
});

it("waits in a hidden tab until the tab becomes visible", async () => {
  visibility = "hidden";
  const { api } = await open();
  show("hidden");
  expect(api.view).not.toHaveBeenCalled();
  show("visible");
  expect(api.view.mock.calls).toEqual([[37]]);
});

it("sends nothing after leaving a card that was never visible", async () => {
  visibility = "hidden";
  const { api, page } = await open();
  page.unmount();
  show("visible");
  await settle();
  expect(api.view).not.toHaveBeenCalled();
});

it("sends one request in Strict Mode and after a new read of the detail", async () => {
  const user = userEvent.setup();
  const api = {
    ...member(),
    bookmark: vi.fn(demo.bookmark).mockRejectedValueOnce(new ApiError(403)),
  };
  render(
    <StrictMode>
      <Providers api={api}>
        <CardDetail id={37} />
      </Providers>
    </StrictMode>,
  );
  await user.click(await screen.findByRole("button", { name: /Kaydet/ }));
  await screen.findByText("Kayıt değişikliği reddedildi.");
  await settle();
  expect(api.detail).toHaveBeenCalledTimes(2);
  expect(api.view.mock.calls).toEqual([[37]]);
});

it("sends one request when Strict Mode repeats the effect of a loaded card", async () => {
  const api = member();
  const card = await api.detail(37);
  renderHook(() => usePilotView(card), {
    // React repeats effects on mount only when Strict Mode is at the root.
    reactStrictMode: true,
    wrapper: ({ children }) => <Providers api={api}>{children}</Providers>,
  });
  await settle();
  expect(api.view.mock.calls).toEqual([[37]]);
});

it("records the next card shown in the same place", async () => {
  const { api, page } = await open();
  const next = await demo.detail(36);
  page.rerender(
    <Providers api={api}>
      <CardDetail id={36} />
    </Providers>,
  );
  await screen.findByText(next.title);
  await settle();
  expect(api.view.mock.calls).toEqual([[37], [36]]);
});

it("records from the dialog but not from the list, and repairs a gap on reopening", async () => {
  const user = userEvent.setup();
  const { title } = await demo.detail(37);
  const api = member();
  api.view.mockRejectedValue(new ApiError(503));
  render(
    <Providers api={api}>
      <Feed initialFilter="all" />
    </Providers>,
  );
  const link = await screen.findByRole("link", { name: title });
  await settle();
  expect(api.view).not.toHaveBeenCalled();

  async function visit() {
    await user.click(link);
    await screen.findByRole("heading", { name: "Fikir" });
    await settle();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  }
  await visit();
  expect(api.view).toHaveBeenCalledTimes(2);
  api.view.mockReset().mockImplementation(demo.view);
  await visit();
  expect(api.view.mock.calls).toEqual([[37]]);
});

it.each([new TypeError("network"), new ApiError(500), new ApiError(503)])(
  "tries once more after %s, then stops without a message",
  async (error) => {
    const api = member();
    api.view.mockRejectedValue(error);
    const { card } = await open(api);
    show("hidden");
    show("visible");
    await settle();
    expect(api.view.mock.calls).toEqual([[37], [37]]);
    expect(screen.getByText(card.title)).toBeVisible();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    expect(screen.queryByRole("alert")).toBeNull();
  },
);

it.each([403, 404, 422])(
  "does not repeat after %i and keeps the card",
  async (status) => {
    const api = member();
    api.view.mockRejectedValue(new ApiError(status));
    const { card } = await open(api);
    expect(api.view).toHaveBeenCalledTimes(1);
    expect(screen.getByText(card.title)).toBeVisible();
    expect(screen.getByRole("button", { name: "Denedim" })).toBeEnabled();
    expect(screen.queryByRole("alert")).toBeNull();
  },
);

it("lets a retry finish quietly after the card is left", async () => {
  const api = member();
  const retry = Promise.withResolvers<{ is_viewed: boolean }>();
  api.view
    .mockRejectedValueOnce(new TypeError("network"))
    .mockReturnValueOnce(retry.promise);
  const { page } = await open(api);
  expect(api.view).toHaveBeenCalledTimes(2);
  page.rerender(<Providers api={api}>{null}</Providers>);
  retry.reject(new TypeError("network"));
  await settle();
  show("visible");
  expect(api.view).toHaveBeenCalledTimes(2);
});

async function openSession(put: (init: RequestInit) => Promise<Response>) {
  const card = { ...(await demo.detail(37)), count_view: true };
  const fetch = vi.fn((_path: string, init: RequestInit) => put(init));
  vi.stubGlobal("fetch", fetch);
  const page = render(
    <Providers
      session={{
        csrf: "token",
        tag: "a",
        key: ["card", 37],
        value: card,
        updatedAt: Date.now(),
      }}
    >
      <CardDetail id={37} />
    </Providers>,
  );
  await settle();
  return { fetch, page, card };
}

it("puts the opening to the pilot route with the session token", async () => {
  const { fetch, card } = await openSession(async () =>
    Response.json({ is_viewed: true }),
  );
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledWith(
    "/api/me/pilot/views/37",
    expect.objectContaining({
      method: "PUT",
      headers: { "X-CSRF-Token": "token" },
      body: undefined,
    }),
  );
  expect(screen.getByText(card.title)).toBeVisible();
});

it("ends the session on 401 without a second request", async () => {
  const replace = vi.fn();
  vi.stubGlobal("location", { ...window.location, replace });
  const { fetch, card } = await openSession(
    async () => new Response(null, { status: 401 }),
  );
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/invite"));
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(card.title)).toBeNull();
});

it("does not retry a request that the end of the session cancelled", async () => {
  const { fetch, page } = await openSession(
    ({ signal }) =>
      new Promise((_resolve, reject) =>
        signal!.addEventListener("abort", () => reject(signal!.reason)),
      ),
  );
  page.unmount();
  await settle();
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("tells a person before joining that first openings are stored", async () => {
  history.replaceState(null, "", "/invite#invitation");
  render(<InviteGate />);
  await screen.findByRole("button", { name: "Daveti kabul et" });
  expect(
    screen.getByText(
      "Pilot boyunca hangi kartları ilk ne zaman açtığın, fikri değerlendirmek için kaydedilir.",
    ),
  ).toBeVisible();
});
