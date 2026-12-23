"use client";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useApi } from "../../lib/queries";
import { categories } from "../../lib/types";
import { Button } from "../ui/Button";
import { StatusMessage } from "../ui/StatusMessage";
import { Photo } from "./CardPreview";

export function MyCards() {
  const api = useApi();
  const list = useInfiniteQuery({
    queryKey: ["mine"],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => api.mine(pageParam),
    getNextPageParam: (page) => page.next_cursor,
  });
  const cards = list.data?.pages.flatMap((page) => page.items);
  return (
    <div className="grid min-w-0 gap-6">
      <h1>Kartlarım</h1>
      <StatusMessage>
        {list.isFetching
          ? "Kartlar yükleniyor…"
          : list.isError
            ? "Kartlar yüklenemedi."
            : cards?.length
              ? cards.length + " kart gösteriliyor."
              : ""}
      </StatusMessage>
      {cards?.length === 0 && !list.hasNextPage && !list.isError && (
        <p>Henüz kart paylaşmadın.</p>
      )}
      <div className="card-grid">
        {cards?.map((row, index) => (
          <article
            className="grid min-w-0 content-start gap-3 bg-card p-4"
            key={row.id}
          >
            <Photo src={row.photo} metadata={row} first={index === 0} />
            <p className="text-meta">
              {categories[row.category]} ·{" "}
              <span>{row.status === "pending" ? "İncelemede" : "Yayında"}</span>
            </p>
            <h2 className="font-serif text-card-title">
              {row.status === "published" ? (
                <a
                  className="inline-flex min-h-11 items-center"
                  href={"/cards/" + row.id}
                >
                  {row.title}
                </a>
              ) : (
                row.title
              )}
            </h2>
            <p>{row.difference}</p>
            {row.materials && <p>Gerekenler · {row.materials}</p>}
            <p className="whitespace-pre-wrap">{row.steps}</p>
            {row.minutes && <p>{row.minutes} dakika</p>}
          </article>
        ))}
      </div>
      {(list.hasNextPage || list.isError) && (
        <Button
          aria-disabled={list.isFetching}
          onClick={() => {
            if (!list.isFetching)
              void (list.hasNextPage
                ? list.fetchNextPage({ cancelRefetch: false })
                : list.refetch());
          }}
        >
          {list.isError ? "Tekrar dene" : "Daha fazla göster"}
        </Button>
      )}
    </div>
  );
}
