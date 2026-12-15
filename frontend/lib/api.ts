import type { Detail, Filter, Page, Preview, Trial, TrialInput } from "./types";
import { z } from "zod";

const issues = z.array(
  z.object({
    field: z.enum(["note", "outcome", "card_id", "request_id", "request"]),
    code: z.enum(["too_long", "too_short", "required", "invalid"]),
  }),
);

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly fields: z.infer<typeof issues> = [],
  ) {
    super("HTTP " + status);
  }
}

export function cardsPath(filter: Filter, cursor: string | null) {
  const params = new URLSearchParams();
  if (filter !== "all") params.set("category", filter);
  if (cursor) params.set("cursor", cursor);
  return "/cards" + (params.size ? "?" + params : "");
}
function after(cursor: string | null) {
  return cursor ? "?cursor=" + encodeURIComponent(cursor) : "";
}
export function createApi(
  csrf: string,
  expire: () => void,
  session?: AbortSignal,
) {
  async function request<T>(
    path: string,
    method = "GET",
    body?: TrialInput,
    signal?: AbortSignal,
  ): Promise<T> {
    const response = await fetch("/api" + path, {
      method,
      cache: "no-store",
      signal:
        session && signal
          ? AbortSignal.any([session, signal])
          : (session ?? signal),
      headers: {
        "X-CSRF-Token": csrf,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (response.status === 401) expire();
    if (response.status === 422 && body) {
      const value = await response.json().catch(() => null);
      session?.throwIfAborted();
      const result = issues.safeParse(value?.detail);
      throw new ApiError(422, result.success ? result.data : []);
    }
    if (!response.ok) throw new ApiError(response.status);
    const value: T = await response.json();
    session?.throwIfAborted();
    return value;
  }
  return {
    cards: (
      filter: Filter,
      cursor: string | null = null,
      signal?: AbortSignal,
    ) =>
      request<Page<Preview>>(
        cardsPath(filter, cursor),
        "GET",
        undefined,
        signal,
      ),
    saved: (cursor: string | null) =>
      request<Page<Preview>>("/me/bookmarks" + after(cursor)),
    detail: (id: number) => request<Detail>("/cards/" + id),
    bookmark: (id: number, saved: boolean) =>
      request<{ is_saved: boolean }>(
        "/me/bookmarks/" + id,
        saved ? "PUT" : "DELETE",
      ),
    trials: (id: number, cursor: string | null) =>
      request<Page<Trial>>("/cards/" + id + "/trials" + after(cursor)),
    submit: (id: number, input: TrialInput) =>
      request<Trial>("/cards/" + id + "/trials", "POST", input),
  };
}

export async function checkHealth(): Promise<boolean> {
  try {
    const response = await fetch("/api/health", { cache: "no-store" });
    return response.ok && (await response.json()).status === "ok";
  } catch {
    return false;
  }
}
