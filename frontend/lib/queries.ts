import { createContext, useContext } from "react";
import { ApiError, type createApi } from "./api";
import {
  skipToken,
  useQuery,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query";
import type { Detail, Page, Preview } from "./types";

export type Api = ReturnType<typeof createApi>;
export const ApiContext = createContext<Api | null>(null);
export function useApi() {
  const api = useContext(ApiContext);
  if (!api) throw new Error("Oturum gerekli");
  return api;
}

export const unavailableMessage = "İçerik artık erişilebilir değil";

export function useUnavailable(id: number | null) {
  return (
    useQuery<boolean>({
      queryKey: ["unavailable", id],
      queryFn: skipToken,
      gcTime: Infinity,
    }).data === true
  );
}

export function unavailable(client: QueryClient, id: number) {
  return client.getQueryData(["unavailable", id]) === true;
}

function archived(client: QueryClient, id: number) {
  return client.getQueryData(["archived", id]) === true;
}

function hidden(client: QueryClient, id: number) {
  return unavailable(client, id) || archived(client, id);
}

export function visiblePage(client: QueryClient, page: Page<Preview>) {
  return {
    ...page,
    items: page.items.filter((card) => !hidden(client, card.id)),
  };
}

type Pages = InfiniteData<Page<Preview>>;
export type BookmarkState = { saved: boolean; busy: boolean };

export function syncSaved(client: QueryClient, card: Preview, saved: boolean) {
  client.setQueryData<BookmarkState>(["bookmark", card.id], {
    saved,
    busy: false,
  });
  if (hidden(client, card.id)) return;
  client.setQueryData<Pages>(["saved"], (old) => {
    if (!old) return old;
    const present = old.pages.some((page) =>
      page.items.some((item) => item.id === card.id),
    );
    if (saved === present) return old;
    return {
      ...old,
      pages: old.pages.map((page, index) => {
        if (saved)
          return index === 0
            ? { ...page, items: [{ ...card, is_saved: true }, ...page.items] }
            : page;
        return {
          ...page,
          items: page.items.filter((item) => item.id !== card.id),
        };
      }),
    };
  });
}

export function refreshDetail(
  client: QueryClient,
  detail: Detail,
  prior: BookmarkState | undefined,
) {
  const { id, title, category, author, photo, published_at, is_saved } = detail;
  const preview = {
    id,
    title,
    category,
    author,
    photo,
    photo_alt: detail.photo_alt,
    photo_equivalent: detail.photo_equivalent,
    published_at,
    is_saved,
  };
  // Archiving is final, so an older response cannot reopen the card.
  client.setQueryData<Detail>(
    ["card", id],
    archived(client, id) ? { ...detail, status: "archived" } : detail,
  );
  const state = client.getQueryData<BookmarkState>(["bookmark", id]);
  const syncBookmark = !prior?.busy && prior === state;
  if (syncBookmark) syncSaved(client, preview, is_saved);
  for (const queryKey of [["cards"], ["saved"]]) {
    client.setQueriesData<Pages>(
      { queryKey },
      (data) =>
        data && {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            items: page.items.map((item) =>
              item.id === id
                ? {
                    ...preview,
                    is_saved: syncBookmark ? is_saved : item.is_saved,
                  }
                : item,
            ),
          })),
        },
    );
  }
}

function mark(
  client: QueryClient,
  name: "archived" | "unavailable",
  id: number,
) {
  client.setQueryDefaults([name], { gcTime: Infinity });
  client.setQueryData([name, id], true);
  for (const queryKey of [["cards"], ["saved"]]) {
    void client.cancelQueries({
      queryKey,
      predicate: (query) =>
        client
          .getQueryData<Pages>(query.queryKey)
          ?.pages.some((page) => page.items.some((card) => card.id === id)) ??
        false,
    });
    client.setQueriesData<Pages>(
      { queryKey },
      (data) =>
        data && {
          ...data,
          pages: data.pages.map((page) => visiblePage(client, page)),
        },
    );
  }
}

export function hideArchived(client: QueryClient, id: number) {
  mark(client, "archived", id);
  client.setQueryData<Detail>(
    ["card", id],
    (detail) => detail && { ...detail, status: "archived" },
  );
}

/** Reads the detail and takes an archived card out of the open lists. */
export async function readDetail(client: QueryClient, api: Api, id: number) {
  const detail = await api.detail(id);
  if (detail.status === "archived") hideArchived(client, id);
  return detail;
}

/**
 * Reads the detail once after a write returned 404. An archived card may stay
 * readable for this person. In every other case the caller removes the card.
 */
export async function archivedDetail(
  client: QueryClient,
  api: Api,
  id: number,
  error: unknown,
) {
  if (
    !(error instanceof ApiError) ||
    error.status !== 404 ||
    unavailable(client, id)
  )
    return;
  const detail = await readDetail(client, api, id).catch(() => undefined);
  if (detail?.status === "archived" && !unavailable(client, id)) return detail;
}

export function removeInaccessible(
  client: QueryClient,
  id: number,
  error: unknown,
  write = false,
) {
  if (unavailable(client, id)) return true;
  if (
    !(error instanceof ApiError) ||
    (error.status !== 404 && (write || error.status !== 403))
  )
    return false;
  mark(client, "unavailable", id);
  for (const queryKey of [
    ["card", id],
    ["bookmark", id],
  ]) {
    void client.cancelQueries({ queryKey });
    client.removeQueries({ queryKey });
  }
  return true;
}
