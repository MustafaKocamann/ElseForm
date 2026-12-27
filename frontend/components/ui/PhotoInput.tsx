import { useCallback, useEffect, useRef, useState, type Ref } from "react";
import {
  fileError,
  storedFields,
  type PhotoFields,
  type StoredPhoto,
} from "../../lib/photo-schema";
import { Photo } from "../cards/CardPreview";
import { Field } from "./Field";
import { RadioGroup } from "./RadioGroup";
import { TextArea } from "./TextArea";
import { Button } from "./Button";

export function useRetryAfter() {
  const [waiting, setWaiting] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  function wait(seconds?: number) {
    if (!seconds) return;
    setWaiting(true);
    timer.current = window.setTimeout(() => setWaiting(false), seconds * 1000);
  }
  return [waiting, wait] as const;
}

type Props = {
  ref?: Ref<HTMLInputElement>;
  required?: boolean;
  stored?: StoredPhoto;
  value: PhotoFields;
  errors: Partial<Record<keyof PhotoFields, { message?: string }>>;
  onChange: (next: PhotoFields) => void;
};

export function PhotoInput({
  ref,
  required,
  stored,
  value,
  errors,
  onChange,
}: Props) {
  const { photo, photo_alt, photo_equivalent } = value;
  const file = photo instanceof File && !fileError(photo) ? photo : null;
  const preview = useCallback(
    (node: HTMLImageElement | null) => {
      if (!node || !file) return;
      const url = URL.createObjectURL(file);
      node.src = url;
      return () => URL.revokeObjectURL(url);
    },
    [file],
  );
  return (
    <div className="grid min-w-0 gap-3">
      <Field
        label={stored ? "Fotoğrafı değiştir" : "Fotoğraf"}
        error={fileError(photo) ?? errors.photo?.message}
        hint={
          (required ? "" : "İsteğe bağlı. ") +
          (stored ? "Yeni dosya seçmezsen kayıtlı fotoğraf kalır. " : "") +
          "Tek JPEG, PNG veya WebP, en fazla 5 MB." +
          (file ? " Seçildi: " + file.name : "")
        }
      >
        {(attrs) => (
          <input
            {...attrs}
            ref={ref}
            name="photo"
            type="file"
            className="min-h-11 min-w-0 max-w-full"
            aria-required={required}
            accept="image/jpeg,image/png,image/webp"
            onChange={({ currentTarget }) => {
              const files = currentTarget.files;
              if (!files?.length) return;
              const selected = files.length === 1 ? files[0] : "multiple";
              currentTarget.value = "";
              onChange({ photo: selected });
            }}
          />
        )}
      </Field>
      {stored && !photo && <Photo src={stored.src} metadata={stored} first />}
      {file && (
        // eslint-disable-next-line @next/next/no-img-element -- The selected file exists only as a local object URL.
        <img
          ref={preview}
          alt="Seçilen fotoğrafın önizlemesi"
          width={720}
          height={540}
          className="h-auto w-full rounded-photo object-contain"
        />
      )}
      {photo && (
        <Button
          className="justify-self-start"
          onClick={(event) => {
            event.currentTarget.form
              ?.querySelector<HTMLInputElement>('[name="photo"]')
              ?.focus();
            onChange(stored ? storedFields(stored) : {});
          }}
        >
          Fotoğrafı kaldır
        </Button>
      )}
      {(file || (stored && !photo)) && (
        <>
          <RadioGroup
            label="Fotoğraftaki tüm bilgiler metinde var mı?"
            required
            name="photo_equivalent"
            error={errors.photo_equivalent?.message}
            options={[
              { label: "Evet", value: "true" },
              { label: "Hayır", value: "false" },
            ]}
            value={photo_equivalent?.toString()}
            onChange={(event) =>
              onChange({
                photo,
                photo_alt,
                photo_equivalent: event.target.value === "true",
              })
            }
          />
          <TextArea
            label="Fotoğraf açıklaması"
            name="photo_alt"
            value={photo_alt ?? ""}
            required={photo_equivalent === false}
            hint="Metinde olmayan bilgileri en fazla 350 karakterle anlat."
            error={errors.photo_alt?.message}
            onChange={(event) =>
              onChange({
                photo,
                photo_equivalent,
                photo_alt: event.target.value,
              })
            }
          />
        </>
      )}
    </div>
  );
}
