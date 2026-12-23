export const categories = { food: "Food", life_hacks: "Life Hacks" } as const;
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
export type AuthorCard = PhotoMetadata &
  Pick<CardInput, "category" | "title" | "difference" | "steps"> & {
    id: number;
    materials: string | null;
    minutes: number | null;
    photo: string;
    status: "pending" | "published";
    published_at: string | null;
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
};
