import { z } from "zod";
import {
  photoFields,
  validatePhoto,
  photoUpload,
  samePhoto,
} from "./photo-schema";
import type { CardInput } from "./types";

const text = (max: number, required = true) =>
  z
    .string()
    .trim()
    .refine((value) => !required || value.length > 0, "Bu alanı doldur.")
    .refine(
      (value) => !value.includes("\0") && Array.from(value).length <= max,
      "En fazla " + max + " karakterlik geçerli bir metin yaz.",
    );

export const cardSchema = z
  .object({
    category: z
      .string()
      .refine(
        (v): boolean => v === "food" || v === "life_hacks",
        "Bir kategori seç.",
      ),
    title: text(80),
    ...photoFields,
    difference: text(240),
    materials: text(300, false),
    steps: text(800),
    minutes: z
      .string()
      .trim()
      .refine(
        (v) =>
          !v || (/^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 2147483647),
        "1 ile 2147483647 arasında tam dakika yaz.",
      ),
  })
  .superRefine(validatePhoto(true));

export type CardFields = z.infer<typeof cardSchema>;
export function submission(
  values: CardFields,
  previous?: CardInput,
): CardInput {
  const { category, title, difference, materials, steps, minutes } = values;
  if (category !== "food" && category !== "life_hacks")
    throw new Error("Kategori eksik");
  const duration = minutes ? Number(minutes) : undefined;
  if (
    previous &&
    previous.category === category &&
    previous.title === title &&
    previous.difference === difference &&
    previous.steps === steps &&
    previous.materials === (materials || undefined) &&
    previous.minutes === duration &&
    samePhoto(previous, values)
  )
    return previous;
  return {
    category,
    title,
    difference,
    steps,
    ...(materials && { materials }),
    ...(duration && { minutes: duration }),
    ...photoUpload(values),
    request_id: crypto.randomUUID(),
  };
}
