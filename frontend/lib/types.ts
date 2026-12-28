export const categories = { food: "Food", life_hacks: "Life Hacks" } as const;
export const statuses = {
  pending: "İncelemede",
  published: "Yayında",
  rejected: "Reddedildi",
  archived: "Arşivlendi",
} as const;
export type Category = keyof typeof categories;
export type Filter = Category | "all";
export type Page<T> = { items: T[]; next_cursor: string | null };
export type PhotoMetadata = {
  photo_alt: string | null;
  photo_equivalent: boolean | null;
};
export type PhotoUpload = {
  photo: File;
  photo_alt?: string;
  photo_equivalent: boolean;
};
export type CardInput = PhotoUpload & {
  category: Category;
  title: string;
  difference: string;
  steps: string;
  materials?: string;
  minutes?: number;
  request_id: string;
};
export type ResubmissionInput = Omit<CardInput, "photo" | "request_id"> & {
  photo?: File;
  submission: number;
};
export type AuthorCard = PhotoMetadata &
  Pick<CardInput, "category" | "title" | "difference" | "steps"> & {
    id: number;
    materials: string | null;
    minutes: number | null;
    photo: string;
    status: keyof typeof statuses;
    published_at: string | null;
    submission: number;
    reason: string | null;
  };
export type PendingCard = AuthorCard & {
  author: string;
  previous_reason: string | null;
};
export type DecisionInput = { submission: number } & (
  { decision: "approved" } | { decision: "rejected"; reason: string }
);
export type ReviewView = {
  card_id: number;
  submission: number;
  decision: "approved" | "rejected" | "closed";
  reason: string | null;
  created_at: string;
};
export type Preview = PhotoMetadata & {
  id: number;
  category: Category;
  title: string;
  author: string;
  published_at: string;
  photo: string;
  is_saved: boolean;
};
export type Outcome = "positive" | "mixed" | "negative";
export type TrialInput = (PhotoUpload | { photo?: undefined }) & {
  outcome: Outcome;
  note: string;
  request_id: string;
};
export type Trial = PhotoMetadata & {
  photo: string | null;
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
  status: "published" | "archived";
  can_close: boolean;
  /** Whether opening this card now should be recorded for the pilot. */
  count_view: boolean;
};
