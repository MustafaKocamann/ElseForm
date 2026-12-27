import { z } from "zod";
import type { PhotoMetadata, PhotoUpload } from "./types";

export const photoFields = {
  photo: z.union([z.instanceof(File), z.literal("multiple")]).optional(),
  photo_equivalent: z.boolean().optional(),
  photo_alt: z.string().optional(),
};
export type PhotoFields = z.infer<z.ZodObject<typeof photoFields>>;

/** A saved photo that stays unless a new file replaces it. */
export type StoredPhoto = PhotoMetadata & { src: string };

export function storedFields(photo: PhotoMetadata): PhotoFields {
  return {
    photo: undefined,
    photo_equivalent: photo.photo_equivalent ?? undefined,
    photo_alt: photo.photo_alt ?? undefined,
  };
}

export function fileError(photo: PhotoFields["photo"]) {
  if (photo === "multiple") return "Yalnızca bir fotoğraf seç.";
  if (photo && photo.size > 5_000_000)
    return "Fotoğraf en fazla 5 MB olabilir.";
}

export function validatePhoto(mode: "required" | "optional" | "stored") {
  return (
    { photo, photo_equivalent, photo_alt }: PhotoFields,
    ctx: z.RefinementCtx,
  ) => {
    function issue(field: keyof PhotoFields, message: string) {
      ctx.addIssue({ code: "custom", path: [field], message });
    }
    if (!photo && mode !== "stored") {
      if (mode === "required") issue("photo", "Bir fotoğraf seç.");
      return;
    }
    const error = fileError(photo);
    if (error) return issue("photo", error);
    if (photo_equivalent === undefined)
      issue(
        "photo_equivalent",
        "Fotoğraftaki bilgilerin metinde olup olmadığını belirt.",
      );
    const alt = photo_alt?.trim() ?? "";
    if (photo_equivalent === false && !alt)
      issue("photo_alt", "Fotoğrafa özgü bilgileri açıkla.");
    if (alt.includes("\0") || Array.from(alt).length > 350)
      issue("photo_alt", "En fazla 350 karakterlik geçerli bir açıklama yaz.");
  };
}

export function photoDetails({ photo_equivalent, photo_alt }: PhotoFields) {
  if (photo_equivalent === undefined)
    throw new Error("Fotoğraf bilgileri eksik.");
  const alt = photo_alt?.trim();
  return { photo_equivalent, ...(alt && { photo_alt: alt }) };
}

export function photoUpload(fields: PhotoFields): PhotoUpload {
  if (!(fields.photo instanceof File))
    throw new Error("Fotoğraf bilgileri eksik.");
  return { photo: fields.photo, ...photoDetails(fields) };
}

export function samePhoto(a: PhotoFields, b: PhotoFields) {
  return (
    a.photo === b.photo &&
    a.photo_equivalent === b.photo_equivalent &&
    (a.photo_alt?.trim() || "") === (b.photo_alt?.trim() || "")
  );
}
