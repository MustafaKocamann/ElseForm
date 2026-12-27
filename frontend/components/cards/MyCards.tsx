"use client";
import { useEffect, useRef, useState } from "react";
import {
  useInfiniteQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import { useSessionSignal } from "../../app/providers";
import { ApiError } from "../../lib/api";
import { hideArchived, unavailableMessage, useApi } from "../../lib/queries";
import {
  categories,
  statuses,
  type AuthorCard,
  type Page,
} from "../../lib/types";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { StatusMessage } from "../ui/StatusMessage";
import { Photo } from "./CardPreview";
import { CorrectionForm, type Leave } from "./CorrectionForm";

const outcomes = {
  pending: "Kart yeniden incelemede",
  published: "Kart yayında",
  rejected: "Kart yeniden reddedildi",
  archived: "Kart arşivlendi",
};
// Every submission has the same address, so the number loads a replaced photo.
function photo(card: AuthorCard) {
  return card.photo + "?v=" + card.submission;
}

export function MyCards() {
  const api = useApi();
  const client = useQueryClient();
  const session = useSessionSignal();
  const [message, announce] = useState("");
  const [correcting, setCorrecting] = useState<AuthorCard | null>(null);
  const leave = useRef<Leave>(null);
  const uncertain = useRef(false);
  const focusNext = useRef<string | null>(null);
  const [archiving, setArchiving] = useState<AuthorCard | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const opener = useRef<{ button: HTMLElement; id: number } | null>(null);
  const list = useInfiniteQuery({
    queryKey: ["mine"],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => api.mine(pageParam),
    getNextPageParam: (page) => page.next_cursor,
  });
  const cards = list.data?.pages.flatMap((page) => page.items);
  const more = list.isFetchNextPageError || (list.hasNextPage && !list.isError);
  useEffect(() => {
    if (!focusNext.current) return;
    document.getElementById(focusNext.current)?.focus();
    focusNext.current = null;
  });
  async function update(id: number, card?: AuthorCard) {
    // A late page would restore the old row.
    await client.cancelQueries({ queryKey: ["mine"] });
    client.setQueryData<InfiniteData<Page<AuthorCard>>>(
      ["mine"],
      (data) =>
        data && {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            items: page.items.flatMap((row) =>
              row.id !== id ? row : (card ?? []),
            ),
          })),
        },
    );
  }
  function correct(card: AuthorCard | null) {
    announce("");
    setCorrecting(card);
    if (!uncertain.current) return;
    uncertain.current = false;
    void list.refetch();
  }
  async function archive(card: AuthorCard) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const saved = await api.archive(card.id);
      if (session.aborted) return;
      hideArchived(client, card.id);
      await update(card.id, saved);
      announce(outcomes.archived);
      setArchiving(null);
    } catch (failure) {
      if (session.aborted) return;
      const status = failure instanceof ApiError ? failure.status : undefined;
      if (status === 404) {
        await update(card.id);
        announce(unavailableMessage);
        setArchiving(null);
      } else if (status === 409) {
        setError("Kartın durumu değiştiği için arşivlenemedi.");
        void list.refetch();
      } else
        setError(
          status === 403
            ? "Bu kartı arşivleme iznin yok."
            : "Arşivleme doğrulanamadı. Tekrar dene.",
        );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid min-w-0 gap-6">
      <h1 id="mine" tabIndex={-1}>
        Kartlarım
      </h1>
      <StatusMessage>
        {list.isFetching
          ? "Kartlar yükleniyor…"
          : list.isError
            ? "Kartlar yüklenemedi."
            : message ||
              (cards?.length ? cards.length + " kart gösteriliyor." : "")}
      </StatusMessage>
      {cards?.length === 0 && !list.hasNextPage && !list.isError && (
        <p>Henüz kart paylaşmadın.</p>
      )}
      <div className="card-grid">
        {cards?.map((row, index) =>
          row.id === correcting?.id ? (
            <article className="col-span-full min-w-0 bg-card p-4" key={row.id}>
              <CorrectionForm
                ref={leave}
                card={correcting}
                src={photo(correcting)}
                onUncertain={(value) => {
                  uncertain.current = value;
                }}
                onSaved={async (card, open) => {
                  await update(card.id, card);
                  announce(outcomes[card.status]);
                  if (!open) return;
                  focusNext.current = "mine-" + card.id;
                  setCorrecting(null);
                }}
                onClose={() => {
                  // The row may change or disappear when the list is read again.
                  focusNext.current = uncertain.current
                    ? "mine"
                    : "mine-" + row.id;
                  correct(null);
                }}
              />
            </article>
          ) : (
            <article
              className="grid min-w-0 content-start gap-3 bg-card p-4"
              key={row.id}
            >
              <Photo src={photo(row)} metadata={row} first={index === 0} />
              <p className="text-meta">
                {categories[row.category]} · <span>{statuses[row.status]}</span>
              </p>
              <h2
                id={"mine-" + row.id}
                tabIndex={-1}
                className="font-serif text-card-title"
              >
                {row.status === "published" ||
                (row.status === "archived" && row.published_at) ? (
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
              {row.reason && (
                <p className="whitespace-pre-wrap">
                  Ret gerekçesi · {row.reason}
                </p>
              )}
              <p>{row.difference}</p>
              {row.materials && <p>Gerekenler · {row.materials}</p>}
              <p className="whitespace-pre-wrap">{row.steps}</p>
              {row.minutes && <p>{row.minutes} dakika</p>}
              {row.status === "rejected" && (
                <Button
                  className="justify-self-start"
                  aria-label={"Düzeltip yeniden gönder — " + row.title}
                  onClick={(event) => {
                    const open = () => correct(row);
                    if (leave.current) leave.current(event.currentTarget, open);
                    else open();
                  }}
                >
                  Düzeltip yeniden gönder
                </Button>
              )}
              {row.status === "published" && (
                <Button
                  className="justify-self-start"
                  aria-label={"Arşivle — " + row.title}
                  onClick={(event) => {
                    opener.current = {
                      button: event.currentTarget,
                      id: row.id,
                    };
                    setError("");
                    setArchiving(row);
                  }}
                >
                  Arşivle
                </Button>
              )}
            </article>
          ),
        )}
      </div>
      {(more || list.isError) && (
        <Button
          aria-disabled={list.isFetching}
          onClick={() => {
            if (list.isFetching) return;
            announce("");
            void (more
              ? list.fetchNextPage({ cancelRefetch: false })
              : list.refetch());
          }}
        >
          {list.isError ? "Tekrar dene" : "Daha fazla göster"}
        </Button>
      )}
      <Dialog
        open={!!archiving}
        title="Kart arşivlensin mi?"
        onOpenChange={(open) => {
          if (!open && !busy) setArchiving(null);
        }}
        onRestore={() => {
          const { button, id } = opener.current!;
          const target = button.isConnected
            ? button
            : (document.getElementById("mine-" + id) ??
              document.getElementById("mine"));
          target?.focus();
        }}
      >
        <p>
          Kart Keşfet ve Kaydedilenler’den kalkacak, yeni sonuç almayacak.
          Geçmişi korunacak. Bu işlem geri alınamaz.
        </p>
        {error && <p role="alert">{error}</p>}
        <div className="mt-4 flex flex-wrap gap-3">
          <Button
            aria-disabled={busy}
            onClick={() => !busy && setArchiving(null)}
          >
            Vazgeç
          </Button>
          <Button
            variant="risk"
            aria-disabled={busy}
            onClick={() => archiving && archive(archiving)}
          >
            {busy ? "Arşivleniyor…" : "Arşivle"}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
