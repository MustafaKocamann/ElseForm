import { useQuery, skipToken, useQueryClient } from "@tanstack/react-query";
import type { Preview } from "../../lib/types";
import {
  useApi,
  syncSaved,
  type BookmarkState,
  archivedDetail,
  readDetail,
  removeInaccessible,
  unavailable,
  unavailableMessage,
} from "../../lib/queries";
import { ApiError } from "../../lib/api";

export function BookmarkButton({
  card,
  announce,
}: {
  card: Preview;
  announce: (message: string) => void;
}) {
  const api = useApi();
  const client = useQueryClient();
  const queryKey = ["bookmark", card.id];
  const { data = { saved: card.is_saved, busy: false } } =
    useQuery<BookmarkState>({
      queryKey,
      initialData: { saved: card.is_saved, busy: false },
      queryFn: skipToken,
      gcTime: Infinity,
    });
  const read = () =>
    unavailable(client, card.id)
      ? undefined
      : client.getQueryData<BookmarkState>(queryKey);
  const set = (saved: boolean, busy: boolean) =>
    client.setQueryData(queryKey, { saved, busy });
  async function toggle() {
    const current = read();
    if (!current) return;
    let wanted = !current.saved;
    set(wanted, true);
    if (current.busy) return;
    let confirmed = current.saved;
    function stop() {
      if (read()) set(confirmed, false);
      announce("Kart arşivlendi");
    }
    while (true) {
      try {
        confirmed = (await api.bookmark(card.id, wanted)).is_saved;
      } catch (error) {
        if (await archivedDetail(client, api, card.id, error)) return stop();
        if (removeInaccessible(client, card.id, error, true)) {
          announce(unavailableMessage);
          return;
        }
        const denied = error instanceof ApiError && error.status === 403;
        if (denied || !(error instanceof ApiError) || error.status >= 500) {
          try {
            const detail = await readDetail(client, api, card.id);
            confirmed = detail.is_saved;
            if (detail.status === "archived") return stop();
            if (denied) {
              if (read()) {
                syncSaved(client, card, confirmed);
                announce("Kayıt değişikliği reddedildi.");
              }
              return;
            }
          } catch (checkError) {
            if (removeInaccessible(client, card.id, checkError)) {
              announce(unavailableMessage);
              return;
            }
            if (read()) {
              set(confirmed, false);
              announce("Kayıt durumu doğrulanamadı.");
            }
            return;
          }
        } else if (read()) {
          set(confirmed, false);
          announce("Kayıt değiştirilemedi.");
          return;
        } else return;
      }
      const latest = read();
      if (!latest) return;
      if (confirmed !== latest.saved && latest.saved !== wanted) {
        wanted = latest.saved;
        continue;
      }
      syncSaved(client, card, confirmed);
      announce(
        confirmed !== latest.saved
          ? "Kayıt değiştirilemedi."
          : confirmed
            ? "Kaydedildi"
            : "Kayıttan çıkarıldı",
      );
      return;
    }
  }
  return (
    <button
      type="button"
      className="relative inline-flex min-h-11 min-w-11 max-w-full items-center gap-2 rounded-control border border-primary px-3 py-2 text-control text-primary"
      aria-label={
        (data.saved ? "Kaydedildi, kayıttan çıkar" : "Kaydet") +
        " — " +
        card.title
      }
      onClick={toggle}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        className="shrink-0"
        strokeWidth="2"
        stroke="currentColor"
        strokeLinejoin="round"
        fill={data.saved ? "currentColor" : "none"}
        aria-hidden="true"
      >
        <path d="M4 2H16V18L10 14L4 18Z" />
      </svg>
      {data.saved ? "Kaydedildi" : "Kaydet"}
    </button>
  );
}
