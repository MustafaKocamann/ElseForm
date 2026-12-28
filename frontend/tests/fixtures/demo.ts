import data from "../../../backend/tests/fixtures/cards.json";
import type {
  AuthorCard,
  CardInput,
  Category,
  DecisionInput,
  Detail,
  Filter,
  Page,
  PendingCard,
  Preview,
  ResubmissionInput,
  ReviewView,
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
    photo_alt: null,
    photo_equivalent: null,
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
  async mine(cursor: string | null) {
    return page<AuthorCard>([], 12, cursor);
  },
  async createCard(input: CardInput): Promise<AuthorCard> {
    const {
      category,
      title,
      difference,
      materials,
      steps,
      minutes,
      photo_equivalent,
      photo_alt,
    } = input;
    return {
      id: 100,
      category,
      title,
      difference,
      materials: materials ?? null,
      steps,
      minutes: minutes ?? null,
      photo_equivalent,
      photo_alt: photo_alt ?? null,
      photo: "/demo/card",
      status: "pending",
      published_at: null,
      submission: 1,
      reason: null,
    };
  },
  async resubmit(id: number, input: ResubmissionInput): Promise<AuthorCard> {
    const card = await demo.createCard({
      ...input,
      photo: input.photo ?? new File([], "stored.webp"),
      request_id: "",
    });
    return { ...card, id, submission: input.submission + 1 };
  },
  async archive(id: number): Promise<AuthorCard> {
    return {
      ...(await demo.detail(id)),
      status: "archived",
      submission: 1,
      reason: null,
    };
  },
  async pending(cursor: string | null) {
    return page<PendingCard>([], 12, cursor);
  },
  async decide(id: number, input: DecisionInput): Promise<ReviewView> {
    return {
      card_id: id,
      submission: input.submission,
      decision: input.decision,
      reason: input.decision === "rejected" ? input.reason : null,
      created_at: "2026-12-27T12:00:00Z",
    };
  },
  async close(id: number, reason: string): Promise<ReviewView> {
    return {
      card_id: id,
      submission: 1,
      decision: "closed",
      reason,
      created_at: "2026-12-27T12:00:00Z",
    };
  },
  async submit(id: number, input: TrialInput): Promise<Trial> {
    const rows = mine(id);
    const duplicate = rows.find((row) => row.request_id === input.request_id);
    if (duplicate) return duplicate;
    const trial = {
      outcome: input.outcome,
      note: input.note,
      request_id: input.request_id,
      photo: input.photo ? "/demo/trial" : null,
      photo_alt: input.photo ? (input.photo_alt ?? null) : null,
      photo_equivalent: input.photo ? input.photo_equivalent : null,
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
      status: "published",
      can_close: false,
      count_view: false,
    };
  },
  async view() {
    return { is_viewed: true };
  },
  async trials(id: number, cursor: string | null) {
    const card = find(id);
    return page<Trial>(
      [
        ...mine(id),
        ...card.trials.map((row) => ({
          ...row,
          photo: null,
          photo_alt: null,
          photo_equivalent: null,
          outcome: row.outcome as Outcome,
          is_owner: row.author === card.author,
        })),
      ],
      5,
      cursor,
    );
  },
};
