import { z } from "zod";
import {
  photoDetails,
  photoFields,
  validatePhoto,
  photoUpload,
  samePhoto,
} from "./photo-schema";
import type { CardInput, ResubmissionInput } from "./types";

const text = (max: number, required = true) =>
  z
    .string()
    .trim()
    .refine((value) => !required || value.length > 0, "Bu alanı doldur.")
    .refine(
      (value) => !value.includes("\0") && Array.from(value).length <= max,
      "En fazla " + max + " karakterlik geçerli bir metin yaz.",
    );

const fields = z.object({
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
});
export const cardSchema = fields.superRefine(validatePhoto("required"));
export const correctionSchema = fields.superRefine(validatePhoto("stored"));

export type CardFields = z.infer<typeof fields>;

function content(values: CardFields) {
  const { category, title, difference, materials, steps, minutes } = values;
  if (category !== "food" && category !== "life_hacks")
    throw new Error("Kategori eksik");
  return {
    category,
    title,
    difference,
    steps,
    ...(materials && { materials }),
    ...(minutes && { minutes: Number(minutes) }),
  } as const;
}

export function submission(
  values: CardFields,
  previous?: CardInput,
): CardInput {
  const next = content(values);
  if (
    previous &&
    previous.category === next.category &&
    previous.title === next.title &&
    previous.difference === next.difference &&
    previous.steps === next.steps &&
    previous.materials === next.materials &&
    previous.minutes === next.minutes &&
    samePhoto(previous, values)
  )
    return previous;
  return {
    ...next,
    ...photoUpload(values),
    request_id: crypto.randomUUID(),
  };
}

/** The rejected number identifies the request, so equal values repeat it. */
export function correction(
  values: CardFields,
  submission: number,
): ResubmissionInput {
  return {
    submission,
    ...content(values),
    ...(values.photo ? photoUpload(values) : photoDetails(values)),
  };
}
