import { expect, it, vi } from "vitest";
import { checkHealth } from "../lib/api";

it("checks the current origin for a healthy API and database", async () => {
  const fetch = vi.fn().mockResolvedValue(Response.json({ status: "ok" }));
  vi.stubGlobal("fetch", fetch);

  await expect(checkHealth()).resolves.toBe(true);
  expect(fetch).toHaveBeenCalledWith("/api/health", { cache: "no-store" });
});

it("reports an unavailable service for an HTTP error or lost connection", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockRejectedValueOnce(new TypeError("Failed to fetch")),
  );

  await expect(checkHealth()).resolves.toBe(false);
  await expect(checkHealth()).resolves.toBe(false);
});

import { createApi } from "../lib/api";

it("sends session-bound same-origin writes and invalidates an expired session", async () => {
  const expire = vi.fn();
  const request = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ is_saved: true }))
    .mockResolvedValueOnce(new Response(null, { status: 401 }));
  vi.stubGlobal("fetch", request);
  const api = createApi("generation", expire);
  await expect(api.bookmark(4, true)).resolves.toEqual({ is_saved: true });
  expect(request).toHaveBeenCalledWith(
    "/api/me/bookmarks/4",
    expect.objectContaining({
      method: "PUT",
      cache: "no-store",
      headers: expect.objectContaining({ "X-CSRF-Token": "generation" }),
    }),
  );
  await expect(api.saved(null)).rejects.toMatchObject({ status: 401 });
  expect(expire).toHaveBeenCalledOnce();
});
