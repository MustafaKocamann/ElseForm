"use client";
import {
  useInfiniteQuery,
  useQueryClient,
  useQuery,
} from "@tanstack/react-query";
import { useState, useRef, useEffect } from "react";
import { api, checkHealth } from "../../lib/api";
import type { Filter } from "../../lib/types";
import { CategoryFilter } from "./CategoryFilter";
import { CardList } from "./CardDetailDialog";
import { Button } from "../ui/Button";
import { StatusMessage } from "../ui/StatusMessage";

export function Feed({ initialFilter }: { initialFilter: Filter }) {
  const [filter, setFilter] = useState(initialFilter);
  const [message, announce] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const client = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState(false);
  const health = useQuery({ queryKey: ["health"], queryFn: checkHealth });
  const list = useInfiniteQuery({
    queryKey: ["cards", filter],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => api.cards(filter, pageParam),
    getNextPageParam: (page) => page.next_cursor,
  });
  const pending = useRef(false);
  const focusNext = useRef<number | null>(null);
  useEffect(() => {
    if (focusNext.current !== null) {
      const link = document.getElementById("card-" + focusNext.current);
      if (link) {
        link.focus();
        focusNext.current = null;
      }
    }
  }, [list.data]);
  const canLoad = list.hasNextPage && !list.isFetching && !refreshing;
  const auto = (list.data?.pages.length ?? 0) < 3 && !list.isFetchNextPageError;
  async function load(manual: boolean) {
    if (!canLoad || pending.current) return;
    pending.current = true;
    const result = await list.fetchNextPage({ cancelRefetch: false });
    pending.current = false;
    const card = result.data?.pages.at(-1)?.items[0];
    if (manual && card && !result.isError) focusNext.current = card.id;
  }
  useEffect(() => {
    const area = root.current?.closest(".page-scroll");
    if (!area || !auto || !canLoad) return;
    function scroll() {
      if (!area || document.hidden || document.querySelector('[role="dialog"]'))
        return;
      if (
        area.scrollTop > 0 &&
        area.scrollHeight - area.scrollTop - area.clientHeight < 240
      )
        void load(false);
    }
    area.addEventListener("scroll", scroll);
    return () => area.removeEventListener("scroll", scroll);
  });
  const version = useRef(0);
  async function refresh() {
    announce("");
    if (refreshing || list.isFetching) return;
    const request = ++version.current;
    setRefreshing(true);
    setFailed(false);
    void health.refetch();
    try {
      const page = await api.cards(filter, null);
      if (version.current !== request) return;
      client.setQueryData(["cards", filter], {
        pages: [page],
        pageParams: [null],
      });
      const area = root.current?.closest(".page-scroll");
      if (area) area.scrollTop = 0;
    } catch {
      if (version.current === request) setFailed(true);
    } finally {
      if (version.current === request) setRefreshing(false);
    }
  }
  function select(value: Filter) {
    announce("");
    version.current++;
    setRefreshing(false);
    setFailed(false);
    history.replaceState(
      null,
      "",
      value === "all" ? "/" : "/?category=" + value,
    );
    setFilter(value);
  }
  const cards = list.data?.pages.flatMap((page) => page.items);
  return (
    <div ref={root} className="grid min-w-0 gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 tabIndex={-1}>Keşfet</h1>
        <Button
          aria-disabled={refreshing || list.isFetching || health.isPending}
          onClick={refresh}
        >
          Yenile
        </Button>
      </div>
      <CategoryFilter value={filter} onChange={select} />
      <StatusMessage>
        {message ||
          (failed
            ? "Yenilenemedi. Önceki kartları görüyorsun."
            : list.isError
              ? "Kartlar yüklenemedi."
              : refreshing || list.isFetching
                ? "Kartlar yükleniyor…"
                : health.isPending
                  ? "Bağlantı kontrol ediliyor…"
                  : health.data
                    ? "Bağlantı hazır."
                    : "Bağlantı kurulamadı.")}
      </StatusMessage>
      {cards?.length === 0 &&
        (filter === "all" ? (
          <p>Henüz yayımlanmış kart yok</p>
        ) : (
          <div>
            <p>Bu kategoride henüz kart yok</p>
            <Button onClick={() => select("all")}>Tümünü göster</Button>
          </div>
        ))}
      <CardList cards={cards ?? []} announce={announce} />
      {list.hasNextPage && !auto && (
        <Button aria-disabled={!canLoad} onClick={() => load(true)}>
          {list.isFetchNextPageError ? "Tekrar dene" : "Daha fazla göster"}
        </Button>
      )}
    </div>
  );
}
