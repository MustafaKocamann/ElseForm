import type {
  AuthorCard,
  CardInput,
  DecisionInput,
  PhotoUpload,
  Detail,
  Filter,
  Page,
  PendingCard,
  Preview,
  ResubmissionInput,
  ReviewView,
  Trial,
  TrialInput,
} from "./types";
import { z } from "zod";

const issue = z.object({
  field: z.enum([
    "note",
    "outcome",
    "card_id",
    "request_id",
    "request",
    "title",
    "category",
    "difference",
    "steps",
    "materials",
    "minutes",
    "photo",
    "photo_alt",
    "photo_equivalent",
    "submission",
    "decision",
    "reason",
  ]),
  code: z.enum(["too_long", "too_short", "required", "invalid"]),
});

function multipart(
  input: Omit<PhotoUpload, "photo"> & { photo?: File },
  fields: Record<string, string | number | undefined>,
) {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields))
    if (value !== undefined && value !== "") data.append(name, String(value));
  if (input.photo) data.append("photo", input.photo);
  data.append("photo_equivalent", String(input.photo_equivalent));
  if (input.photo_alt) data.append("photo_alt", input.photo_alt);
  return data;
}

function retryDelay(value: string | null) {
  if (!value) return;
  const seconds = /^\d+$/.test(value)
    ? Number(value)
    : Math.ceil((Date.parse(value) - Date.now()) / 1000);
  if (Number.isSafeInteger(seconds) && seconds > 0) return seconds;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly fields: z.infer<typeof issue>[] = [],
    readonly retryAfter?: number,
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
    body?: FormData | string,
    signal?: AbortSignal,
  ): Promise<T> {
    const active =
      session && signal
        ? AbortSignal.any([session, signal])
        : (session ?? signal);
    active?.throwIfAborted();
    const response = await fetch("/api" + path, {
      method,
      cache: "no-store",
      signal: active,
      headers: {
        "X-CSRF-Token": csrf,
        ...(typeof body === "string"
          ? { "Content-Type": "application/json" }
          : {}),
      },
      body,
    });
    active?.throwIfAborted();
    if (response.status === 401) expire();
    if (!response.ok) {
      const fields: z.infer<typeof issue>[] = [];
      if (response.status === 422 && body) {
        const value = await response.json().catch(() => null);
        active?.throwIfAborted();
        if (Array.isArray(value?.detail))
          for (const entry of value.detail) {
            const parsed = issue.safeParse(entry);
            if (parsed.success) fields.push(parsed.data);
          }
      }
      throw new ApiError(
        response.status,
        fields,
        retryDelay(response.headers.get("Retry-After")),
      );
    }
    const value: T = await response.json();
    active?.throwIfAborted();
    return value;
  }
  return {
    mine: (cursor: string | null) =>
      request<Page<AuthorCard>>("/me/cards" + after(cursor)),
    createCard: (input: CardInput) => {
      const {
        request_id,
        category,
        title,
        difference,
        steps,
        materials,
        minutes,
      } = input;
      return request<AuthorCard>(
        "/cards",
        "POST",
        multipart(input, {
          request_id,
          category,
          title,
          difference,
          steps,
          materials,
          minutes,
        }),
      );
    },
    resubmit: (id: number, input: ResubmissionInput) => {
      const {
        submission,
        category,
        title,
        difference,
        steps,
        materials,
        minutes,
      } = input;
      return request<AuthorCard>(
        "/cards/" + id + "/resubmit",
        "POST",
        multipart(input, {
          submission,
          category,
          title,
          difference,
          steps,
          materials,
          minutes,
        }),
      );
    },
    archive: (id: number) =>
      request<AuthorCard>("/cards/" + id + "/archive", "POST"),
    pending: (cursor: string | null) =>
      request<Page<PendingCard>>("/reviews/pending" + after(cursor)),
    decide: (id: number, input: DecisionInput) =>
      request<ReviewView>(
        "/cards/" + id + "/reviews",
        "POST",
        JSON.stringify(input),
      ),
    close: (id: number, reason: string) =>
      request<ReviewView>(
        "/cards/" + id + "/close",
        "POST",
        JSON.stringify({ reason }),
      ),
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
    view: (id: number) =>
      request<{ is_viewed: boolean }>("/me/pilot/views/" + id, "PUT"),
    trials: (id: number, cursor: string | null) =>
      request<Page<Trial>>("/cards/" + id + "/trials" + after(cursor)),
    submit: (id: number, input: TrialInput) => {
      const { request_id, note, outcome } = input;
      const fields = { request_id, note, outcome };
      return request<Trial>(
        "/cards/" + id + "/trials" + (input.photo ? "/with-photo" : ""),
        "POST",
        input.photo ? multipart(input, fields) : JSON.stringify(fields),
      );
    },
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
