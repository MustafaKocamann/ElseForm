import { useEffect, useEffectEvent, type RefObject } from "react";
import type { UseFormReturn } from "react-hook-form";
import type { ApiError } from "../../lib/api";
import type { CardFields as Fields } from "../../lib/card-schema";
import type { StoredPhoto } from "../../lib/photo-schema";
import { categories } from "../../lib/types";
import { PhotoInput } from "../ui/PhotoInput";
import { RadioGroup } from "../ui/RadioGroup";
import { TextArea } from "../ui/TextArea";
import { TextField } from "../ui/TextField";

const order = [
  "category",
  "title",
  "photo",
  "photo_equivalent",
  "photo_alt",
  "difference",
  "materials",
  "steps",
  "minutes",
] as const;

/** Focuses the first invalid field after a finished submission unlocks it. */
export function useErrorFocus(
  node: RefObject<HTMLFormElement | null>,
  form: UseFormReturn<Fields>,
  active: () => boolean,
) {
  const { errors, submitCount } = form.formState;
  const focus = useEffectEvent(() => {
    const name = order.find((key) => errors[key]);
    if (name && active())
      node.current
        ?.querySelector<HTMLElement>('[name="' + name + '"]')
        ?.focus();
  });
  useEffect(() => {
    if (submitCount) focus();
  }, [submitCount]);
}

/** Marks the fields a 413 or 422 response refused and tells if it named any. */
export function markRefused(
  error: ApiError,
  setError: UseFormReturn<Fields>["setError"],
) {
  const refused = order.filter((name) =>
    error.status === 413
      ? name === "photo"
      : error.fields.some((issue) => issue.field === name),
  );
  for (const name of refused)
    setError(name, {
      message:
        name === "photo"
          ? "Geçerli bir JPEG, PNG veya WebP seç (en fazla 5 MB)."
          : "Bu alanı kontrol et.",
    });
  return refused.length > 0;
}

export function useExitWarning(
  risk: boolean,
  signal: AbortSignal,
  leaving: RefObject<boolean>,
  onLink: (link: HTMLAnchorElement) => void,
) {
  const ask = useEffectEvent(onLink);
  useEffect(() => {
    if (!risk) return;
    function unload(event: BeforeUnloadEvent) {
      if (!signal.aborted && !leaving.current) event.preventDefault();
    }
    function click(event: MouseEvent) {
      if (
        signal.aborted ||
        leaving.current ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.shiftKey ||
        event.ctrlKey ||
        event.altKey
      )
        return;
      const link =
        event.target instanceof Element ? event.target.closest("a") : null;
      if (
        !link ||
        link.hasAttribute("download") ||
        link.getAttribute("href")?.startsWith("#") ||
        (link.target && link.target !== "_self")
      )
        return;
      event.preventDefault();
      ask(link);
    }
    document.addEventListener("click", click, true);
    window.addEventListener("beforeunload", unload);
    return () => {
      document.removeEventListener("click", click, true);
      window.removeEventListener("beforeunload", unload);
    };
  }, [risk, signal, leaving]);
}

export function CardFields({
  form: {
    register,
    setValue,
    clearErrors,
    formState: { errors },
  },
  values,
  stored,
}: {
  form: UseFormReturn<Fields>;
  values: Partial<Fields>;
  stored?: StoredPhoto;
}) {
  return (
    <>
      <RadioGroup
        label="Kategori"
        name="category"
        required
        options={Object.entries(categories).map(([value, label]) => ({
          value,
          label,
        }))}
        value={values.category}
        onChange={(event) => {
          setValue("category", event.target.value);
          clearErrors("category");
        }}
        error={errors.category?.message}
      />
      <TextField
        label="Başlık"
        required
        {...register("title")}
        error={errors.title?.message}
      />
      <PhotoInput
        required={!stored}
        stored={stored}
        value={values}
        errors={errors}
        onChange={(next) => {
          clearErrors(["photo", "photo_alt", "photo_equivalent"]);
          setValue("photo", next.photo);
          setValue("photo_equivalent", next.photo_equivalent);
          setValue("photo_alt", next.photo_alt);
        }}
      />
      <TextArea
        label="Neyi farklı yaptın?"
        required
        {...register("difference")}
        error={errors.difference?.message}
      />
      <TextArea
        label="Neye ihtiyacın var?"
        hint="İsteğe bağlı. Boş bırakırsan gerekenleri adımlarda anlat."
        {...register("materials")}
        error={errors.materials?.message}
      />
      <TextArea
        label="Nasıl yaptın?"
        required
        {...register("steps")}
        error={errors.steps?.message}
      />
      <TextField
        label="Tahmini dakika"
        hint="İsteğe bağlı."
        inputMode="numeric"
        {...register("minutes")}
        error={errors.minutes?.message}
      />
    </>
  );
}
