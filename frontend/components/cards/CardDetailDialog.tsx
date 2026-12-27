import { useEffect, useState, useRef } from "react";
import { ExitGuard } from "../trials/TrialForm";
import { Dialog } from "../ui/Dialog";
import type { Preview } from "../../lib/types";
import { CardPreview } from "./CardPreview";
import { CardDetail, closedMessage } from "./CardDetail";
import { useUnavailable, unavailableMessage } from "../../lib/queries";

export function CardList({
  cards,
  announce,
}: {
  cards: Preview[];
  announce: (message: string) => void;
}) {
  // An archived card leaves the list, so keep the title it was opened with.
  const [opened, setOpened] = useState<Preview | null>(null);
  const selected = opened?.id ?? null;
  const [closed, setClosed] = useState<number | null>(null);
  const lost = useUnavailable(selected);
  const title = (cards.find((card) => card.id === selected) ?? opened)?.title;
  const heading = useRef<HTMLHeadingElement>(null);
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
      setOpened((current) =>
        current && current.id === event.state?.detail
          ? current
          : (cards.find((c) => c.id === event.state?.detail) ?? null),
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
    setOpened(card);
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
        title={
          lost
            ? closed === selected
              ? closedMessage
              : unavailableMessage
            : (title ?? "Kart detayı")
        }
        titleRef={heading}
        onRestore={restore}
        onOpenChange={(open) => {
          if (!open) history.back();
        }}
      >
        <ExitGuard value={guard}>
          {selected && (
            <CardDetail
              key={selected}
              id={selected}
              dialogTitle={heading}
              onClosed={() => setClosed(selected)}
            />
          )}
        </ExitGuard>
      </Dialog>
    </>
  );
}
