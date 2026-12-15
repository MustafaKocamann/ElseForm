"use client";
import { useState } from "react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useApi, visiblePage } from "../../lib/queries";
import { CardList } from "./CardDetailDialog";
import { Button } from "../ui/Button";
import { StatusMessage } from "../ui/StatusMessage";

export function SavedList() {
  const api = useApi();
  const client = useQueryClient();
  const [message, announce] = useState("");
  const list = useInfiniteQuery({
    queryKey: ["saved"],
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) =>
      visiblePage(client, await api.saved(pageParam)),
    getNextPageParam: (page) => page.next_cursor,
  });
  const cards = list.data?.pages.flatMap((page) => page.items);
  return (
    <div className="grid min-w-0 gap-6">
      <div>
        <h1 tabIndex={-1}>Kaydedilenler</h1>
        <p>Yalnızca sen görebilirsin.</p>
      </div>
      <StatusMessage>
        {list.isPending
          ? "Kartlar yükleniyor…"
          : list.isError
            ? "Kartlar yüklenemedi."
            : message}
      </StatusMessage>
      {cards?.length === 0 && !list.hasNextPage && (
        <div>
          <p>Henüz kart kaydetmedin</p>
          <Link className="inline-flex min-h-11 items-center" href="/">
            Keşfet
          </Link>
        </div>
      )}
      <CardList cards={cards ?? []} announce={announce} />
      {(list.hasNextPage || list.isError) && (
        <Button
          aria-disabled={list.isFetching}
          onClick={() =>
            list.hasNextPage
              ? list.fetchNextPage({ cancelRefetch: false })
              : list.refetch()
          }
        >
          {list.isError ? "Tekrar dene" : "Daha fazla göster"}
        </Button>
      )}
    </div>
  );
}
