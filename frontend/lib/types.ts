export const categories = { food: "Food", life_hacks: "Life Hacks" } as const;
export type Category = keyof typeof categories;
export type Filter = Category | "all";
export type Page<T> = { items: T[]; next_cursor: string | null };
export type Preview = {
  id: number;
  category: Category;
  title: string;
  author: string;
  published_at: string;
  photo: string;
  is_saved: boolean;
};
export type Outcome = "positive" | "mixed" | "negative";
export type TrialInput = { outcome: Outcome; note: string; request_id: string };
export type Trial = {
  id: number;
  author: string;
  is_owner: boolean;
  outcome: Outcome;
  note: string;
};
export type Detail = Preview & {
  difference: string;
  materials: string | null;
  minutes: number | null;
  steps: string;
  trials: Page<Trial>;
  has_tried: boolean;
};
