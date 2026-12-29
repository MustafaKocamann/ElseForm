"use client";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSessionSignal } from "../../app/providers";
import { ApiError } from "../../lib/api";
import {
  useApi,
  useUnavailable,
  readDetail,
  removeInaccessible,
  unavailable,
  unavailableMessage,
} from "../../lib/queries";
import { usePilotView } from "../../lib/pilot";
import { LostNote } from "../trials/TrialForm";
import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { BookmarkButton } from "./BookmarkButton";
import { categories, statuses, type Detail } from "../../lib/types";
import { Photo } from "./CardPreview";
import { TrialList } from "../trials/TrialList";
import { ReasonForm } from "../reviews/ReasonForm";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { StatusMessage } from "../ui/StatusMessage";

export const closedMessage = "Kart kapatıldı";

export function CardDetail({
  id,
  dialogTitle,
  onClosed,
}: {
  id: number;
  /** The title of the surrounding dialog. The page shows its own heading. */
  dialogTitle?: RefObject<HTMLHeadingElement | null>;
  onClosed?: () => void;
}) {
  const [note, setNote] = useState("");
  // Closing removes the detail, so its result stays out here.
  const [closed, setClosed] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const lost = useUnavailable(id);
  return (
    <>
      {!dialogTitle && (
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
          {!dialogTitle &&
            (closed ? (
              <h1 ref={heading} tabIndex={-1}>
                {closedMessage}
              </h1>
            ) : (
              <div role="status">
                <h1>{unavailableMessage}</h1>
              </div>
            ))}
          {note && <LostNote note={note} />}
        </>
      ) : (
        <AvailableDetail
          id={id}
          dialog={!!dialogTitle}
          note={note}
          setNote={setNote}
          result={dialogTitle ?? heading}
          onClosed={() => {
            setClosed(true);
            onClosed?.();
          }}
        />
      )}
    </>
  );
}

export function Idea({
  card,
}: {
  card: Pick<Detail, "difference" | "materials" | "minutes" | "steps">;
}) {
  return (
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
  );
}

function AvailableDetail({
  id,
  dialog,
  note,
  setNote,
  result,
  onClosed,
}: {
  id: number;
  dialog: boolean;
  note: string;
  setNote: (value: string) => void;
  result: RefObject<HTMLHeadingElement | null>;
  onClosed: () => void;
}) {
  const api = useApi();
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["card", id],
    gcTime: dialog ? 0 : undefined,
    // The cleanup removes this query just before the screen changes.
    enabled: !unavailable(client, id),
    queryFn: async () => {
      try {
        return await readDetail(client, api, id);
      } catch (error) {
        removeInaccessible(client, id, error);
        throw error;
      }
    },
  });
  const card = query.data;
  usePilotView(card);
  const [message, announce] = useState("");
  const label = useRef<HTMLParagraphElement>(null);
  const status = card?.status;
  const previous = useRef(status);
  useLayoutEffect(() => {
    // Archiving removes the buttons, so the focused one may be gone.
    if (
      previous.current === "published" &&
      status === "archived" &&
      document.activeElement === document.body
    )
      label.current?.focus();
    previous.current = status;
  }, [status]);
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
          {card.status === "archived" ? (
            <p ref={label} tabIndex={-1} className="text-control">
              {statuses.archived}
            </p>
          ) : (
            <BookmarkButton card={card} announce={announce} />
          )}
        </div>
        <StatusMessage>{message}</StatusMessage>
      </div>
      <div className={dialog ? "grid min-w-0 gap-6" : "detail-layout"}>
        <Photo src={card.photo} metadata={card} first />
        <div className="grid min-w-0 content-start gap-8">
          <Idea card={card} />
          <TrialList
            key={card.id}
            card={card}
            announce={announce}
            note={note}
            setNote={setNote}
          />
          {card.can_close && (
            <CloseCard id={id} result={result} onClosed={onClosed} />
          )}
        </div>
      </div>
    </div>
  );
}

function CloseCard({
  id,
  result,
  onClosed,
}: {
  id: number;
  result: RefObject<HTMLHeadingElement | null>;
  onClosed: () => void;
}) {
  const api = useApi();
  const client = useQueryClient();
  const session = useSessionSignal();
  const opener = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function close(reason: string) {
    setBusy(true);
    setError("");
    try {
      await api.close(id, reason);
      if (session.aborted) return;
      onClosed();
      // From here on every read returns 404, so use the same cleanup.
      removeInaccessible(client, id, new ApiError(404));
    } catch (failure) {
      if (session.aborted || removeInaccessible(client, id, failure, true))
        return;
      const status = failure instanceof ApiError ? failure.status : undefined;
      setBusy(false);
      setError(
        status === 403
          ? "Bu kartı kapatma iznin yok."
          : status === 409
            ? "Kartın durumu değiştiği için kapatılamadı."
            : status === 422
              ? "Gerekçe kabul edilmedi. Kontrol edip tekrar dene."
              : "Kapatma doğrulanamadı. Tekrar dene.",
      );
    }
  }
  return (
    <>
      <Button
        ref={opener}
        variant="risk"
        className="justify-self-start"
        onClick={() => {
          setError("");
          setOpen(true);
        }}
      >
        Güvenlik nedeniyle kapat
      </Button>
      <Dialog
        open={open}
        title="Kart kapatılsın mı?"
        onOpenChange={(value) => {
          if (!value && !busy) setOpen(false);
        }}
        onRestore={() => {
          // The button is gone once the card is closed.
          if (opener.current) opener.current.focus();
          else result.current?.focus();
        }}
      >
        <p className="mb-4">
          Kart, denemeleri ve fotoğrafları yazarı dahil herkese kapanacak. Bu
          işlem uygulamada geri alınamaz.
        </p>
        <ReasonForm
          action="Kartı kapat"
          hint="Gerekçe karar kaydında saklanır."
          busy={busy}
          error={error}
          onSubmit={close}
          onCancel={() => setOpen(false)}
        />
      </Dialog>
    </>
  );
}
