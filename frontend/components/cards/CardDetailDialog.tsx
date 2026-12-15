import { useEffect, useState, useRef } from "react";
import { ExitGuard } from "../trials/TrialForm";
import { Dialog } from "../ui/Dialog";
import type { Preview } from "../../lib/types";
import { CardPreview } from "./CardPreview";
import { CardDetail } from "./CardDetail";
import { useUnavailable, unavailableMessage } from "../../lib/queries";

export function CardList({
  cards,
  announce,
}: {
  cards: Preview[];
  announce: (message: string) => void;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const lost = useUnavailable(selected);
  const title = cards.find((card) => card.id === selected)?.title;
  const guard = useRef<null | (() => boolean)>(null);
  useEffect(() => {
    const shell = document.querySelector<HTMLElement>(".app-shell");
    if (!selected || !shell) return;
    shell.inert = true;
    return () => {
      shell.inert = false;
    };
  }, [selected]);
  useEffect(() => {
    function navigate(event: PopStateEvent) {
      if (event.state?.returnCard && guard.current?.()) {
        history.forward();
        return;
      }
      setSelected((current) =>
        current && current === event.state?.detail
          ? current
          : (cards.find((c) => c.id === event.state?.detail)?.id ?? null),
      );
    }
    window.addEventListener("popstate", navigate);
    return () => window.removeEventListener("popstate", navigate);
  }, [cards]);
  function open(card: Preview, index: number) {
    const top = document.querySelector(".page-scroll")?.scrollTop;
    history.replaceState(
      { returnCard: card.id, next: cards[index + 1]?.id, top },
      "",
    );
    history.pushState({ detail: card.id }, "", "/cards/" + card.id);
    setSelected(card.id);
  }
  function restore() {
    const { returnCard, next, top } = history.state ?? {};
    const area = document.querySelector(".page-scroll");
    if (area && top !== undefined) area.scrollTop = top;
    const target =
      document.getElementById("card-" + returnCard) ??
      document.getElementById("card-" + next) ??
      document.querySelector("h1");
    target?.focus({
      preventScroll: !!document.getElementById("card-" + returnCard),
    });
  }
  return (
    <>
      <div className="card-grid">
        {cards.map((card, i) => (
          <CardPreview
            key={card.id}
            card={card}
            first={!i}
            announce={announce}
            onOpen={() => open(card, i)}
          />
        ))}
      </div>
      <Dialog
        open={!!selected}
        title={lost ? unavailableMessage : (title ?? "Kart detayı")}
        onRestore={restore}
        onOpenChange={(open) => {
          if (!open) history.back();
        }}
      >
        <ExitGuard value={guard}>
          {selected && <CardDetail key={selected} id={selected} dialog />}
        </ExitGuard>
      </Dialog>
    </>
  );
}
