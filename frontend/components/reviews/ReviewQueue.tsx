"use client";
import { useEffect, useRef, useState } from "react";
import { useSessionSignal } from "../../app/providers";
import { ApiError } from "../../lib/api";
import { unavailableMessage, useApi } from "../../lib/queries";
import {
  categories,
  type DecisionInput,
  type Page,
  type PendingCard,
} from "../../lib/types";
import { Idea } from "../cards/CardDetail";
import { Photo, submittedPhoto } from "../cards/CardPreview";
import { Button } from "../ui/Button";
import { StatusMessage } from "../ui/StatusMessage";
import { ReasonForm } from "./ReasonForm";

// A corrected card keeps its ID, so the number separates the two submissions.
function identity(card: PendingCard) {
  return card.id + ":" + card.submission;
}

export function ReviewQueue({ first }: { first: Page<PendingCard> }) {
  const api = useApi();
  const session = useSessionSignal();
  const [cards, setCards] = useState(first.items);
  const [cursor, setCursor] = useState(first.next_cursor);
  const [phase, setPhase] = useState<"ready" | "loading" | "failed" | "denied">(
    "ready",
  );
  const [message, announce] = useState("");
  const [waiting, setWaiting] = useState(0);
  const skipped = useRef(new Set<string>());
  const heading = useRef<HTMLHeadingElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const card = cards.at(0);
  useEffect(() => {
    if (!moved.current) return;
    (title.current ?? heading.current)?.focus();
    if (card || phase !== "loading") moved.current = false;
  }, [card, phase]);
  async function load(from: string | null) {
    moved.current = true;
    setPhase("loading");
    let next = from;
    let fromStart = from === null;
    let left = 0;
    try {
      while (true) {
        const page = await api.pending(next);
        if (session.aborted) return;
        const items = page.items.filter(
          (row) => !skipped.current.has(identity(row)),
        );
        left += page.items.length - items.length;
        next = page.next_cursor;
        if (items.length || (next === null && fromStart)) {
          setCards(items);
          setCursor(next);
          setWaiting(left);
          setPhase("ready");
          return;
        }
        // A resubmitted card can sort before the current position.
        if (next === null) {
          fromStart = true;
          left = 0;
        }
      }
    } catch (error) {
      if (session.aborted) return;
      setCursor(next);
      setPhase(
        error instanceof ApiError && error.status === 403 ? "denied" : "failed",
      );
    }
  }
  function advance(result: string) {
    announce(result);
    moved.current = true;
    setCards(cards.slice(1));
    if (cards.length === 1) void load(cursor);
  }
  const status = {
    ready: "",
    loading: "Kartlar yükleniyor…",
    failed: "Kartlar yüklenemedi.",
    denied: unavailableMessage,
  }[phase];
  return (
    <div className="grid min-w-0 gap-6">
      <h1 ref={heading} tabIndex={-1}>
        İnceleme
      </h1>
      <StatusMessage>
        {phase === "denied"
          ? status
          : [message, status].filter(Boolean).join(" · ")}
      </StatusMessage>
      {card && (
        <ReviewCard
          key={identity(card)}
          card={card}
          title={title}
          onDecided={advance}
          onSkip={() => {
            skipped.current.add(identity(card));
            advance("Kart atlandı, incelemede kalıyor");
          }}
          onDenied={() => {
            moved.current = true;
            setCards([]);
            setPhase("denied");
          }}
        />
      )}
      {!card && phase === "failed" && (
        <Button className="justify-self-start" onClick={() => load(cursor)}>
          Tekrar dene
        </Button>
      )}
      {!card &&
        phase === "ready" &&
        (waiting ? (
          <>
            <p>{waiting} atlanan kart incelemede bekliyor.</p>
            <Button
              className="justify-self-start"
              onClick={() => {
                skipped.current.clear();
                announce("");
                void load(null);
              }}
            >
              Atlananları yeniden göster
            </Button>
          </>
        ) : (
          <p>İncelenecek kart yok</p>
        ))}
    </div>
  );
}

const photoReasons = {
  loading: "Onaylamak için fotoğrafın yüklenmesini bekle.",
  failed:
    "Fotoğraf yüklenemedi, bu yüzden kart onaylanamaz. Reddedebilir veya sonraki karta geçebilirsin.",
  loaded: undefined,
};

function ReviewCard({
  card,
  title,
  onDecided,
  onSkip,
  onDenied,
}: {
  card: PendingCard;
  title: React.Ref<HTMLHeadingElement>;
  onDecided: (result: string) => void;
  onSkip: () => void;
  onDenied: () => void;
}) {
  const api = useApi();
  const session = useSessionSignal();
  const [photo, setPhoto] = useState<keyof typeof photoReasons>("loading");
  const [mode, setMode] = useState<"initial" | "rejecting" | "cancelled">(
    "initial",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function decide(input: DecisionInput) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api.decide(card.id, input);
      if (session.aborted) return;
      onDecided(
        input.decision === "approved" ? "Kart onaylandı" : "Kart reddedildi",
      );
    } catch (failure) {
      if (session.aborted) return;
      const status = failure instanceof ApiError ? failure.status : undefined;
      if (status === 403) onDenied();
      else if (status === 409 || status === 404)
        onDecided("Kartın durumu değişti, kuyruktan çıkarıldı");
      else {
        setBusy(false);
        setError(
          status === 422
            ? "Karar kabul edilmedi. Gerekçeyi kontrol et."
            : "Karar doğrulanamadı. Aynı kararı tekrar gönderebilirsin.",
        );
      }
    }
  }
  return (
    <article className="grid min-w-0 gap-6">
      <div className="grid gap-2">
        <h2 ref={title} tabIndex={-1} className="font-serif text-title">
          {card.title}
        </h2>
        <p className="text-meta text-muted-foreground">
          {categories[card.category]} · {card.author}
        </p>
        {card.previous_reason && (
          <p className="whitespace-pre-wrap">
            Önceki ret gerekçesi · {card.previous_reason}
          </p>
        )}
      </div>
      <div className="detail-layout">
        <Photo
          src={submittedPhoto(card)}
          metadata={card}
          first
          onResult={(loaded) => setPhoto(loaded ? "loaded" : "failed")}
        />
        <div className="grid min-w-0 content-start gap-8">
          <Idea card={card} />
          {mode === "rejecting" ? (
            <ReasonForm
              action="Reddet"
              hint="Yazar bu gerekçeyi Kartlarım’da görür."
              autoFocus
              busy={busy}
              error={error}
              onSubmit={(reason) =>
                decide({
                  submission: card.submission,
                  decision: "rejected",
                  reason,
                })
              }
              onCancel={() => {
                setError("");
                setMode("cancelled");
              }}
            />
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <Button
                disabledReason={photoReasons[photo]}
                aria-disabled={busy}
                onClick={() =>
                  decide({ submission: card.submission, decision: "approved" })
                }
              >
                {busy ? "Gönderiliyor…" : "Onayla"}
              </Button>
              <Button
                variant="risk"
                autoFocus={mode === "cancelled"}
                aria-disabled={busy}
                onClick={() => {
                  if (busy) return;
                  setError("");
                  setMode("rejecting");
                }}
              >
                Reddet
              </Button>
              <Button aria-disabled={busy} onClick={() => !busy && onSkip()}>
                Sonraki kart
              </Button>
              {error && (
                <p role="alert" className="w-full">
                  {error}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
