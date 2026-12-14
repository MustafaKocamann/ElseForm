import { z } from "zod";
export const outcomes = {
  food: { positive: "Beğendim", mixed: "Kararsızım", negative: "Beğenmedim" },
  life_hacks: {
    positive: "İşe yaradı",
    mixed: "Kısmen işe yaradı",
    negative: "İşe yaramadı",
  },
};
export const trialSchema = z.object({
  outcome: z.enum(["positive", "mixed", "negative"], {
    error: "Bir sonuç seç.",
  }),
  note: z
    .string()
    .trim()
    .min(1, "Kısa bir not yaz.")
    .refine(
      (value) => Array.from(value).length <= 500,
      "Notun en fazla 500 karakter olabilir.",
    ),
});
