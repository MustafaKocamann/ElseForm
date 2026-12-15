// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { Providers } from "../app/providers";
import { SavedList } from "../components/cards/SavedList";
import { demo } from "./fixtures/demo";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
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
  await waitFor(() =>
    expect(clients.get("A")?.getQueryState(["saved"])?.status).toBe("success"),
  );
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
