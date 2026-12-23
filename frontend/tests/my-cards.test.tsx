// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, it, vi, expect } from "vitest";
import { Providers } from "../app/providers";
import { MyCards } from "../components/cards/MyCards";
import { demo } from "./fixtures/demo";
import { ApiError } from "../lib/api";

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
