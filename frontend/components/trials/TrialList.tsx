import { useRef, useState } from "react";
import { useSessionSignal } from "../../app/providers";
import { Photo } from "../cards/CardPreview";
import type { Detail, Trial } from "../../lib/types";
import { useApi, removeInaccessible, unavailable } from "../../lib/queries";
import { useQueryClient } from "@tanstack/react-query";
import { outcomes } from "../../lib/trial-schema";
import { Button } from "../ui/Button";
import { TrialForm } from "./TrialForm";

export function TrialList({
  card,
  announce,
  setNote,
}: {
  card: Detail;
  announce: (message: string) => void;
  setNote?: (value: string) => void;
}) {
  const api = useApi();
  const session = useSessionSignal();
  const list = useRef<HTMLElement>(null);
  const client = useQueryClient();
  const [mode, setMode] = useState<"initial" | "writing" | "finished">(
    "initial",
  );
  const [tried, setTried] = useState(card.has_tried);
  const [page, setPage] = useState(card.trials);
  const [loading, setLoading] = useState(false);
  const labels = outcomes[card.category];
  function finish(row?: Trial) {
    if (session.aborted || unavailable(client, card.id)) return;
    setNote?.("");
    if (row) {
      setPage((prev) => ({
        ...prev,
        items: [row, ...prev.items.filter((item) => item.id !== row.id)],
      }));
      setTried(true);
      announce("Denemen paylaşıldı");
    }
    setMode("finished");
  }
  async function more() {
    if (loading) return;
    setLoading(true);
    try {
      const next = await api.trials(card.id, page.next_cursor);
      if (session.aborted || !list.current || unavailable(client, card.id))
        return;
      setPage((prev) => ({
        ...next,
        items: [
          ...new Map(
            [...prev.items, ...next.items].map((row) => [row.id, row]),
          ).values(),
        ],
      }));
      announce("Önceki denemeler yüklendi.");
    } catch (error) {
      if (
        session.aborted ||
        !list.current ||
        removeInaccessible(client, card.id, error)
      )
        return;
      announce("Denemeler yüklenemedi. Tekrar dene.");
    } finally {
      if (!session.aborted && list.current) setLoading(false);
    }
  }
  return (
    <>
      {mode === "writing" ? (
        <TrialForm
          card={card}
          onCancel={() => finish()}
          onSuccess={finish}
          setNote={setNote}
          onRefresh={(detail) => {
            setPage(detail.trials);
            setTried(detail.has_tried);
          }}
        />
      ) : (
        <Button
          className="justify-self-start"
          autoFocus={mode === "finished"}
          onClick={() => {
            announce("");
            setMode("writing");
          }}
        >
          {tried ? "Tekrar denedim" : "Denedim"}
        </Button>
      )}
      <section ref={list} className="grid min-w-0 gap-4">
        <h2 className="text-section">Denemeler</h2>
        {!page.items.length ? (
          <p>Henüz deneme paylaşılmadı</p>
        ) : (
          <ol className="grid min-w-0 gap-4">
            {page.items.map((row) => (
              <li className="min-w-0" key={row.id}>
                <p className="border-l-2 border-ef-accent pl-3 text-control">
                  {labels[row.outcome]} · {row.author}
                  {row.is_owner && (
                    <span className="ml-2 text-meta">Kart sahibi</span>
                  )}
                </p>
                <p className="ml-[2px] whitespace-pre-wrap pl-3">{row.note}</p>
                {row.photo && <Photo src={row.photo} metadata={row} />}
              </li>
            ))}
          </ol>
        )}
        {page.next_cursor && (
          <Button aria-disabled={loading} onClick={more}>
            Daha fazla deneme göster
          </Button>
        )}
      </section>
    </>
  );
}
