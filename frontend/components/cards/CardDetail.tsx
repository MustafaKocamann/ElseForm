"use client";
import { useQuery } from "@tanstack/react-query";
import { useApi } from "../../lib/queries";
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
  const api = useApi();
  const query = useQuery({
    queryKey: ["card", id],
    gcTime: dialog ? 0 : undefined,
    queryFn: () => api.detail(id),
  });
  const card = query.data;
  const [message, announce] = useState("");
  if (!card)
    return (
      <StatusMessage>
        {query.isPending
          ? "Kart yükleniyor…"
          : "İçerik artık erişilebilir değil"}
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
        <Photo src={card.photo} first />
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
          <TrialList card={card} announce={announce} />
        </div>
      </div>
    </div>
  );
}
