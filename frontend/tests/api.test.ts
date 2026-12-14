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
