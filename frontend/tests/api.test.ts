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

it("keeps private reads and both upload routes session bound", async () => {
  const fetch = vi.fn<(url: string, options: RequestInit) => Promise<Response>>(
    async () => Response.json({}),
  );
  vi.stubGlobal("fetch", fetch);
  const signal = new AbortController().signal;
  const api = createApi("csrf", vi.fn(), signal);
  const photo = new File(["png"], "a.png");
  const upload = {
    photo,
    photo_equivalent: false,
    photo_alt: "alt",
    request_id: "id",
    extra: "private",
  };
  const trial = { note: "ok", outcome: "mixed" as const, request_id: "id" };
  await api.mine("+/");
  await api.createCard({
    ...upload,
    title: "a",
    category: "food",
    difference: "b",
    steps: "c",
    minutes: 3,
  });
  await api.submit(7, { ...trial, ...upload });
  await api.submit(7, { ...trial });
  const calls = fetch.mock.calls;
  expect(calls.map(([url]) => url)).toEqual([
    "/api/me/cards?cursor=%2B%2F",
    "/api/cards",
    "/api/cards/7/trials/with-photo",
    "/api/cards/7/trials",
  ]);
  for (const [, init] of calls)
    expect(init).toMatchObject({
      signal,
      cache: "no-store",
      headers: { "X-CSRF-Token": "csrf" },
    });
  for (const [, init] of calls.slice(1, 3))
    expect(init.headers).toEqual({ "X-CSRF-Token": "csrf" });
  expect(calls.map(([, init]) => init.method)).toEqual([
    "GET",
    "POST",
    "POST",
    "POST",
  ]);
  for (const [, init] of calls.slice(1, 3))
    expect((init.body as FormData).getAll("photo")).toHaveLength(1);
  const fields = (index: number) =>
    Object.fromEntries(calls[index][1].body as FormData);
  const common = {
    photo,
    photo_equivalent: "false",
    photo_alt: "alt",
    request_id: "id",
  };
  expect(fields(1)).toEqual({
    ...common,
    title: "a",
    category: "food",
    difference: "b",
    steps: "c",
    minutes: "3",
  });
  expect(fields(2)).toEqual({ ...common, ...trial });
  expect(JSON.parse(String(calls[3][1].body))).toEqual(trial);
  expect(calls[3][1].headers).toHaveProperty(
    "Content-Type",
    "application/json",
  );
});
it.each([200, 422])("ignores late decoded %i responses", async (status) => {
  const controller = new AbortController();
  vi.stubGlobal("fetch", async () => ({
    status,
    ok: status === 200,
    json: async () => {
      controller.abort();
      return {};
    },
  }));
  await expect(
    createApi("x", vi.fn(), controller.signal).submit(1, {
      note: "a",
      outcome: "positive",
      request_id: "r",
    }),
  ).rejects.toMatchObject({ name: "AbortError" });
});
it.each([403, 409, 413, 422, 503])(
  "filters issues and exposes HTTP %i",
  async (status) => {
    const valid = { field: "photo_alt", code: "invalid" };
    vi.stubGlobal("fetch", async () =>
      Response.json(
        { detail: [null, valid, { field: "unknown", code: "invalid" }] },
        { status, headers: { "Retry-After": "3" } },
      ),
    );
    await expect(
      createApi("x", vi.fn()).submit(1, {
        note: "a",
        outcome: "positive",
        request_id: "r",
      }),
    ).rejects.toMatchObject({
      status,
      retryAfter: 3,
      fields: status === 422 ? [valid] : [],
    });
  },
);

it("sends review, archive and closure calls to their own routes", async () => {
  const fetch = vi.fn<(url: string, options: RequestInit) => Promise<Response>>(
    async () => Response.json({}),
  );
  vi.stubGlobal("fetch", fetch);
  const signal = new AbortController().signal;
  const api = createApi("csrf", vi.fn(), signal);
  const rejection = {
    submission: 2,
    decision: "rejected" as const,
    reason: "Eksik adım",
  };
  await api.pending("+/");
  await api.decide(7, rejection);
  await api.decide(7, { submission: 3, decision: "approved" });
  await api.archive(7);
  await api.close(7, "Yangın riski");
  const calls = fetch.mock.calls;
  expect(calls.map(([url, init]) => [init.method, url])).toEqual([
    ["GET", "/api/reviews/pending?cursor=%2B%2F"],
    ["POST", "/api/cards/7/reviews"],
    ["POST", "/api/cards/7/reviews"],
    ["POST", "/api/cards/7/archive"],
    ["POST", "/api/cards/7/close"],
  ]);
  for (const [, init] of calls)
    expect(init).toMatchObject({
      signal,
      cache: "no-store",
      headers: { "X-CSRF-Token": "csrf" },
    });
  expect(JSON.parse(String(calls[1][1].body))).toEqual(rejection);
  expect(JSON.parse(String(calls[2][1].body))).toEqual({
    submission: 3,
    decision: "approved",
  });
  expect(calls[3][1].body).toBeUndefined();
  expect(JSON.parse(String(calls[4][1].body))).toEqual({
    reason: "Yangın riski",
  });
});

it("resubmits a card with its submission number and an optional photo", async () => {
  const fetch = vi.fn<(url: string, options: RequestInit) => Promise<Response>>(
    async () => Response.json({}),
  );
  vi.stubGlobal("fetch", fetch);
  const api = createApi("csrf", vi.fn());
  const input = {
    submission: 1,
    title: "a",
    category: "food" as const,
    difference: "b",
    steps: "c",
    photo_equivalent: true,
    extra: "private",
  };
  const photo = new File(["png"], "a.png");
  await api.resubmit(7, input);
  await api.resubmit(7, { ...input, photo });
  const calls = fetch.mock.calls;
  for (const [url, init] of calls) {
    expect(url).toBe("/api/cards/7/resubmit");
    expect(init.method).toBe("POST");
  }
  const sent = {
    submission: "1",
    title: "a",
    category: "food",
    difference: "b",
    steps: "c",
    photo_equivalent: "true",
  };
  expect(Object.fromEntries(calls[0][1].body as FormData)).toEqual(sent);
  expect(Object.fromEntries(calls[1][1].body as FormData)).toEqual({
    ...sent,
    photo,
  });
});

it.each(["submission", "decision", "reason"])(
  "keeps a %s issue from a review response",
  async (field) => {
    const issue = { field, code: "required" };
    vi.stubGlobal("fetch", async () =>
      Response.json({ detail: [issue] }, { status: 422 }),
    );
    await expect(createApi("x", vi.fn()).close(1, "a")).rejects.toMatchObject({
      status: 422,
      fields: [issue],
    });
  },
);
