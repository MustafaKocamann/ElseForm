// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { Providers, useDraftSession } from "../app/providers";
import { InviteGate } from "../components/auth/InviteGate";
import { draftSnapshot, saveDraft } from "../lib/card-draft";
import { SavedList } from "../components/cards/SavedList";
import { demo } from "./fixtures/demo";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  sessionStorage.clear();
  history.replaceState(null, "", "/");
});

it("keeps a successful late private page out of the next account's cache", async () => {
  const waiting = Promise.withResolvers<Response>();
  const fetch = vi.fn(() => waiting.promise);
  vi.stubGlobal("fetch", fetch);
  const clients = new Map<string, QueryClient>();
  function Records({ account }: { account: string }) {
    clients.set(account, useQueryClient());
    return <SavedList />;
  }
  const empty = {
    pageParams: [null],
    pages: [{ items: [], next_cursor: null }],
  };
  const mounted = render(
    <Providers
      session={{
        csrf: "A",
        tag: "a",
        key: ["cards", "all"],
        value: await demo.cards("all"),
        updatedAt: Date.now(),
      }}
    >
      <Records account="A" />
    </Providers>,
  );
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
  mounted.rerender(
    <Providers
      session={{
        csrf: "B",
        tag: "b",
        key: ["saved"],
        value: empty,
        updatedAt: Date.now(),
      }}
    >
      <Records account="B" />
    </Providers>,
  );
  const privatePage = await demo.cards("food");
  expect(privatePage.items.length).toBeGreaterThan(0);
  waiting.resolve(Response.json(privatePage));
  await act(async () => {
    await waiting.promise;
  });
  expect(clients.get("A")?.getQueryCache().getAll()).toHaveLength(0);
  expect(clients.get("B")?.getQueryData(["saved"])).toEqual(empty);
  expect(screen.queryByRole("article")).toBeNull();
  expect(screen.getByText("Henüz kart kaydetmedin")).toBeInTheDocument();
});

it("hydrates a private list once and discards it when the session changes", async () => {
  const first = await demo.cards("all");
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const mounted = render(
    <Providers
      session={{
        csrf: "one",
        tag: "a",
        key: ["saved"],
        value: { pageParams: [null], pages: [first] },
        updatedAt: Date.now(),
      }}
    >
      <SavedList />
    </Providers>,
  );
  expect(screen.getAllByRole("article")).toHaveLength(12);
  expect(fetch).not.toHaveBeenCalled();
  mounted.rerender(
    <Providers
      session={{
        csrf: "two",
        tag: "b",
        key: ["saved"],
        value: {
          pageParams: [null],
          pages: [{ items: [], next_cursor: null }],
        },
        updatedAt: Date.now(),
      }}
    >
      <SavedList />
    </Providers>,
  );
  expect(screen.queryByRole("article")).toBeNull();
  expect(screen.getByText("Henüz kart kaydetmedin")).toBeInTheDocument();
  expect(fetch).not.toHaveBeenCalled();
});

it("does not expose late responses after a session ends", async () => {
  const waiting = Promise.withResolvers<Response>();
  vi.stubGlobal(
    "fetch",
    vi.fn(() => waiting.promise),
  );
  const controller = new AbortController();
  const { createApi } = await import("../lib/api");
  const api = createApi("one", () => {}, controller.signal);
  const result = api.saved(null);
  controller.abort();
  waiting.resolve(Response.json({ items: [], next_cursor: null }));
  await expect(result).rejects.toMatchObject({ name: "AbortError" });
});

it("retains server data when the list mounts a task after the provider", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const first = await demo.cards("food");
  const session = {
    csrf: "one",
    tag: "a",
    key: ["saved"],
    value: { pageParams: [null], pages: [first] },
    updatedAt: Date.now(),
  };
  const mounted = render(<Providers session={session}>{null}</Providers>);
  await new Promise((resolve) => setTimeout(resolve, 0));
  mounted.rerender(
    <Providers session={session}>
      <SavedList />
    </Providers>,
  );
  expect(fetch).not.toHaveBeenCalled();
  expect(screen.getAllByRole("article")).toHaveLength(12);
});

const text = {
  category: "food",
  title: "private",
  difference: "",
  materials: "",
  steps: "",
  minutes: "",
};
const session = { csrf: "csrf", tag: "current" };

it("suspends callbacks and hides content without dropping text on persisted pagehide", () => {
  saveDraft(session.tag, text);
  const before = draftSnapshot();
  let signal: AbortSignal | undefined;
  function PrivateContent() {
    signal = useDraftSession().signal;
    return <p>Private</p>;
  }
  render(
    <Providers session={session}>
      <PrivateContent />
    </Providers>,
  );
  expect(screen.getByText("Private")).toBeVisible();
  act(() => {
    window.dispatchEvent(
      new PageTransitionEvent("pagehide", { persisted: true }),
    );
  });
  expect(screen.queryByText("Private")).toBeNull();
  expect(signal!.aborted).toBe(true);
  expect(draftSnapshot()).toBe(before);
});

it("clears a previous login's draft on session replacement", () => {
  saveDraft(session.tag, text);
  const mounted = render(<Providers session={session}>{null}</Providers>);
  mounted.rerender(
    <Providers session={{ csrf: "new", tag: "new" }}>{null}</Providers>,
  );
  expect(draftSnapshot()).toBeNull();
});

it.each([200, 401, 503, 0])(
  "rechecks on invite entry and only removes text on confirmed expiry (%i)",
  async (status) => {
    saveDraft(session.tag, text);
    const before = draftSnapshot();
    const fetch = status
      ? vi.fn().mockResolvedValue(new Response(null, { status }))
      : vi.fn().mockRejectedValue(new Error("offline"));
    vi.stubGlobal("fetch", fetch);
    render(<InviteGate />);
    await screen.findByText(/Bu bağlantı geçerli değil/);
    expect(fetch).toHaveBeenCalledWith(
      "/api/me/cards",
      expect.objectContaining({ cache: "no-store" }),
    );
    expect(draftSnapshot()).toBe(status === 401 ? null : before);
  },
);

it.each(["edited", "unmounted"])("ignores a late 401 when %s", async (mode) => {
  saveDraft(session.tag, text);
  const pending = Promise.withResolvers<Response>();
  vi.stubGlobal(
    "fetch",
    vi.fn(() => pending.promise),
  );
  const mounted = render(<InviteGate />);
  await screen.findByText(/Bu bağlantı geçerli değil/);
  if (mode === "edited") saveDraft(session.tag, { ...text, title: "changed" });
  else mounted.unmount();
  const before = draftSnapshot();
  await act(async () => {
    pending.resolve(new Response(null, { status: 401 }));
    await pending.promise;
  });
  expect(draftSnapshot()).toBe(before);
});

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: "session" }) }),
}));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(path);
  },
}));

it("derives a purpose-specific login tag without hydrating the author's list on the form", async () => {
  const { initialQuery } = await import("../lib/session");
  const data = { items: [{ title: "private" }], next_cursor: null };
  const fetch = vi.fn(async () =>
    Response.json(data, { headers: { "x-csrf-token": "login" } }),
  );
  vi.stubGlobal("fetch", fetch);
  const form = await initialQuery("/me/cards");
  expect(form).toEqual({
    csrf: "login",
    tag: "913ffc7490a7e3e816cb009f3ea0d99f1007478a7a53ed3d7d159cfb754de910",
  });
  expect(fetch).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/me\/cards$/),
    { cache: "no-store", headers: { cookie: "elseform=session" } },
  );
  const mine = await initialQuery("/me/cards", ["mine"]);
  expect(mine).toMatchObject({
    ...form,
    key: ["mine"],
    value: { pageParams: [null], pages: [data] },
  });
});

it("marks only a reviewer's session", async () => {
  const { initialQuery } = await import("../lib/session");
  const data = { items: [], next_cursor: null };
  const headers = { "x-csrf-token": "login" };
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(
        Response.json(data, { headers: { ...headers, "x-reviewer": "1" } }),
      )
      .mockResolvedValueOnce(
        Response.json(data, { headers: { ...headers, "x-reviewer": "1" } }),
      )
      .mockResolvedValueOnce(Response.json(data, { headers })),
  );
  expect(await initialQuery("/me/cards")).toMatchObject({ reviewer: true });
  expect(await initialQuery("/me/cards", ["mine"])).toMatchObject({
    reviewer: true,
    key: ["mine"],
  });
  expect(await initialQuery("/me/cards")).not.toHaveProperty("reviewer");
});

it("keeps private routes unmounted on inconclusive server reads and redirects on 401", async () => {
  const { initialQuery } = await import("../lib/session");
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ items: [] }))
      .mockResolvedValueOnce(
        new Response("invalid", { headers: { "x-csrf-token": "login" } }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 401 })),
  );
  for (let i = 0; i < 4; i++)
    await expect(initialQuery("/me/cards")).resolves.toBeNull();
  await expect(initialQuery("/me/cards")).rejects.toThrow("/invite");
});

it("shows only retry after inconclusive cache restoration", async () => {
  const fetch = vi.fn().mockRejectedValue(new Error("offline"));
  vi.stubGlobal("fetch", fetch);
  saveDraft(session.tag, text);
  const before = draftSnapshot();
  render(<Providers session={session}>Private</Providers>);
  act(() => {
    window.dispatchEvent(
      new PageTransitionEvent("pagehide", { persisted: true }),
    );
    window.dispatchEvent(
      new PageTransitionEvent("pageshow", { persisted: true }),
    );
  });
  await screen.findByRole("button", { name: /Oturum doğrulanamadı/ });
  expect(screen.queryByText("Private")).toBeNull();
  expect(fetch).toHaveBeenCalledWith(
    "/api/me/cards",
    expect.objectContaining({
      headers: { "X-CSRF-Token": session.csrf },
      cache: "no-store",
    }),
  );
  expect(draftSnapshot()).toBe(before);
});

it("warns on blocked storage during invite entry and account replacement", async () => {
  vi.stubGlobal("sessionStorage", {
    getItem() {
      throw new Error("blocked");
    },
  });
  const invite = render(<InviteGate />);
  await screen.findByText(/Eski kart taslağı silinemedi/);
  invite.unmount();
  const mounted = render(<Providers session={session}>{null}</Providers>);
  mounted.rerender(
    <Providers session={{ tag: "new", csrf: "new" }}>{null}</Providers>,
  );
  await screen.findByText(/Eski kart taslağı silinemedi/);
});

it("does not remove a newer draft or navigate after a late invitation acceptance", async () => {
  const { fireEvent } = await import("@testing-library/react");
  const post = Promise.withResolvers<Response>();
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 200 }))
    .mockReturnValueOnce(post.promise);
  vi.stubGlobal("fetch", fetch);
  const replace = vi.fn();
  vi.stubGlobal("location", { hash: "#invitation", search: "", replace });
  const notify = vi.fn();
  vi.stubGlobal(
    "BroadcastChannel",
    class {
      postMessage = notify;
      close() {}
    },
  );
  saveDraft(session.tag, text);
  const mounted = render(<InviteGate />);
  const name = await screen.findByLabelText("Görünen ad");
  fireEvent.change(name, { target: { value: "Aslı" } });
  fireEvent.click(screen.getByRole("button", { name: "Daveti kabul et" }));
  expect(fetch).toHaveBeenCalledTimes(2);
  mounted.unmount();
  saveDraft(session.tag, { ...text, title: "newer" });
  const before = draftSnapshot();
  await act(async () => {
    post.resolve(new Response(null, { status: 200 }));
    await post.promise;
  });
  expect(notify).toHaveBeenCalledWith("changed");
  expect(draftSnapshot()).toBe(before);
  expect(replace).not.toHaveBeenCalled();
});

it("clears on persisted pageshow 401 before redirecting", async () => {
  const replace = vi.fn();
  vi.stubGlobal("location", { replace });
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response(null, { status: 401 })),
  );
  saveDraft(session.tag, text);
  render(<Providers session={session}>Private</Providers>);
  act(() => {
    window.dispatchEvent(
      new PageTransitionEvent("pagehide", { persisted: true }),
    );
    window.dispatchEvent(
      new PageTransitionEvent("pageshow", { persisted: true }),
    );
  });
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/invite"));
  expect(draftSnapshot()).toBeNull();
  expect(screen.queryByText("Private")).toBeNull();
});
