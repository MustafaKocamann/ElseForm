import { useEffect, useRef } from "react";
import { ApiError } from "./api";
import { useApi, type Api } from "./queries";
import type { Detail } from "./types";

/** Measurement stays silent, so nothing here reaches the screen. */
async function record(api: Api, id: number) {
  for (let attempt = 0; attempt < 2; attempt++)
    try {
      await api.view(id);
      return;
    } catch (error) {
      if (error instanceof ApiError && error.status < 500) return;
    }
}

/**
 * Records the first real opening of a card during a pilot. The server decides
 * whether an opening counts. The card may not have loaded yet.
 */
export function usePilotView(card: Detail | undefined) {
  const api = useApi();
  const sent = useRef<number>(undefined);
  const id = card?.count_view ? card.id : undefined;
  useEffect(() => {
    if (id === undefined) return;
    const send = () => {
      if (sent.current === id || document.visibilityState !== "visible") return;
      sent.current = id;
      void record(api, id);
    };
    send();
    document.addEventListener("visibilitychange", send);
    return () => document.removeEventListener("visibilitychange", send);
  }, [api, id]);
}
