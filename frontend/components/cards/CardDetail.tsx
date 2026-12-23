"use client";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  useApi,
  useUnavailable,
  removeInaccessible,
  unavailableMessage,
} from "../../lib/queries";
import { LostNote } from "../trials/TrialForm";
import { useState } from "react";
import { BookmarkButton } from "./BookmarkButton";
import { categories } from "../../lib/types";
import { Photo } from "./CardPreview";
import { TrialList } from "../trials/TrialList";
import { StatusMessage } from "../ui/StatusMessage";

export function CardDetail({
  id,
  dialog = false,
}: {
  id: number;
  dialog?: boolean;
}) {
  const [note, setNote] = useState("");
  const lost = useUnavailable(id);
  return (
    <>
      {!dialog && (
        <Link
          href="/"
          className="mb-4 inline-flex min-h-11 items-center"
          prefetch={false}
          onNavigate={(event) => {
            // A trial with only a local photo also relies on beforeunload.
            event.preventDefault();
            window.location.assign("/");
          }}
        >
          Keşfe dön
        </Link>
      )}
      {lost ? (
        <>
          {!dialog && <StatusMessage>{unavailableMessage}</StatusMessage>}
          {note && <LostNote note={note} />}
        </>
      ) : (
        <AvailableDetail id={id} dialog={dialog} setNote={setNote} />
      )}
    </>
  );
}

function AvailableDetail({
  id,
  dialog,
  setNote,
}: {
  id: number;
  dialog: boolean;
  setNote: (value: string) => void;
}) {
  const api = useApi();
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["card", id],
    gcTime: dialog ? 0 : undefined,
    queryFn: async () => {
      try {
        return await api.detail(id);
      } catch (error) {
        removeInaccessible(client, id, error);
        throw error;
      }
    },
  });
  const card = query.data;
  const [message, announce] = useState("");
  if (!card)
    return (
      <StatusMessage>
        {query.isPending ? "Kart yükleniyor…" : "Kart yüklenemedi."}
      </StatusMessage>
    );
  return (
    <div className="grid min-w-0 gap-6">
      <div>
        {!dialog && <h1>{card.title}</h1>}
        <p className="text-meta text-muted-foreground">
          {categories[card.category]} · {card.author}
        </p>
        <div className="mt-3">
          <BookmarkButton card={card} announce={announce} />
        </div>
        <StatusMessage>{message}</StatusMessage>
      </div>
      <div className={dialog ? "grid min-w-0 gap-6" : "detail-layout"}>
        <Photo src={card.photo} metadata={card} first />
        <div className="grid min-w-0 content-start gap-8">
          <section className="grid gap-3 border-l-2 border-primary pl-3">
            <h2 className="text-section">Fikir</h2>
            <p>{card.difference}</p>
            {card.materials && (
              <p>
                <strong>Malzemeler</strong> · {card.materials}
              </p>
            )}
            {card.minutes != null && <p>{card.minutes} dakika</p>}
            <h3 className="text-control">Adımlar</h3>
            <p className="whitespace-pre-line">{card.steps}</p>
          </section>
          <TrialList
            key={card.id}
            card={card}
            announce={announce}
            setNote={setNote}
          />
        </div>
      </div>
    </div>
  );
}
