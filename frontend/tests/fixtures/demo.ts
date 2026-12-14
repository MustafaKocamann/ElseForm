import data from "../../../backend/tests/fixtures/cards.json";
import type {
  Category,
  Detail,
  Filter,
  Page,
  Preview,
  Trial,
  TrialInput,
  Outcome,
} from "../../lib/types";

function page<T>(rows: T[], size: number, cursor: string | null): Page<T> {
  const start = cursor ? Number(atob(cursor)) : 0;
  const end = start + size;
  return {
    items: rows.slice(start, end),
    next_cursor: end < rows.length ? btoa(String(end)) : null,
  };
}
function find(id: number) {
  const card = data.find((row) => row.id === id);
  if (!card) throw new Error("İçerik artık erişilebilir değil");
  return card;
}
function saved(): number[] {
  return typeof window === "undefined"
    ? []
    : JSON.parse(sessionStorage.getItem("saved") ?? "[]");
}
function preview({
  id,
  author,
  category,
  title,
  photo,
  published_at,
}: (typeof data)[number]): Preview {
  return {
    id,
    author,
    category: category as Category,
    title,
    photo: "/demo/" + photo,
    published_at,
    is_saved: saved().includes(id),
  };
}
function mine(id: number): (Trial & { request_id: string })[] {
  return typeof window === "undefined"
    ? []
    : JSON.parse(sessionStorage.getItem("trials-" + id) ?? "[]");
}
export const demo = {
  async submit(id: number, input: TrialInput): Promise<Trial> {
    const rows = mine(id);
    const duplicate = rows.find((row) => row.request_id === input.request_id);
    if (duplicate) return duplicate;
    const trial = {
      ...input,
      id: 100 + rows.length,
      author: "Aslı",
      is_owner: false,
    };
    sessionStorage.setItem("trials-" + id, JSON.stringify([trial, ...rows]));
    return trial;
  },
  async bookmark(id: number, value: boolean) {
    const ids = saved().filter((key) => key !== id);
    if (value) ids.unshift(id);
    sessionStorage.setItem("saved", JSON.stringify(ids));
    return { is_saved: value };
  },
  async saved(cursor: string | null) {
    return page(
      saved().map((id) => preview(find(id))),
      12,
      cursor,
    );
  },
  async cards(filter: Filter, cursor: string | null = null) {
    return page(
      data
        .filter((row) => filter === "all" || row.category === filter)
        .map(preview),
      12,
      cursor,
    );
  },
  async detail(id: number): Promise<Detail> {
    const card = find(id);
    const { difference, materials, minutes, steps } = card;
    return {
      ...preview(card),
      difference,
      materials,
      minutes,
      steps,
      trials: await demo.trials(id, null),
      has_tried: mine(id).length > 0,
    };
  },
  async trials(id: number, cursor: string | null) {
    const card = find(id);
    return page<Trial>(
      [
        ...mine(id),
        ...card.trials.map((row) => ({
          ...row,
          outcome: row.outcome as Outcome,
          is_owner: row.author === card.author,
        })),
      ],
      5,
      cursor,
    );
  },
};
