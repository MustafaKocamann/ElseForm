import {
  useQuery,
  skipToken,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import type { Preview, Page } from "../../lib/types";
import { useApi } from "../../lib/queries";

type State = { saved: boolean; busy: boolean };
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
  const { data = { saved: card.is_saved, busy: false } } = useQuery<State>({
    queryKey,
    initialData: { saved: card.is_saved, busy: false },
    queryFn: skipToken,
    gcTime: Infinity,
  });
  const read = () => client.getQueryData<State>(queryKey);
  const set = (saved: boolean, busy: boolean) =>
    client.setQueryData(queryKey, { saved, busy });
  async function toggle() {
    const current = read();
    if (!current) return;
    let wanted = !current.saved;
    set(wanted, true);
    if (current.busy) return;
    let confirmed = current.saved;
    while (true) {
      try {
        confirmed = (await api.bookmark(card.id, wanted)).is_saved;
      } catch (error) {
        if (error instanceof TypeError) {
          try {
            confirmed = (await api.detail(card.id)).is_saved;
          } catch {
            if (read()) {
              set(confirmed, false);
              announce("Kayıt durumu doğrulanamadı.");
            }
            return;
          }
        }
        if (read()) {
          set(confirmed, false);
          announce(
            confirmed === wanted
              ? "Kayıt durumu doğrulandı."
              : "Kayıt değiştirilemedi.",
          );
        }
        return;
      }
      const latest = read();
      if (!latest) return;
      if (confirmed !== latest.saved) {
        wanted = latest.saved;
        continue;
      }
      set(confirmed, false);
      if (!confirmed)
        client.setQueryData<InfiniteData<Page<Preview>>>(
          ["saved"],
          (old) =>
            old && {
              ...old,
              pages: old.pages.map((page) => ({
                ...page,
                items: page.items.filter((item) => item.id !== card.id),
              })),
            },
        );
      announce(confirmed ? "Kaydedildi" : "Kayıttan çıkarıldı");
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
