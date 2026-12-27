import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import { Dialog } from "../ui/Dialog";
export const ExitGuard = createContext<RefObject<
  null | (() => boolean)
> | null>(null);
import { useForm, Controller, useWatch } from "react-hook-form";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../../lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { trialSchema, outcomes } from "../../lib/trial-schema";
import type { Detail, Trial, TrialInput } from "../../lib/types";
import {
  useApi,
  archivedDetail,
  readDetail,
  removeInaccessible,
  unavailable,
  refreshDetail,
  type BookmarkState,
} from "../../lib/queries";
import { useSessionSignal } from "../../app/providers";
import { PhotoInput, useRetryAfter } from "../ui/PhotoInput";
import {
  photoUpload,
  samePhoto,
  type PhotoFields,
} from "../../lib/photo-schema";
import type { z } from "zod";
import { RadioGroup } from "../ui/RadioGroup";
import { Button } from "../ui/Button";
import { TextArea } from "../ui/TextArea";

export function LostNote({ note }: { note: string }) {
  const session = useSessionSignal();
  const leaving = useRef(false);
  const guardRef = useContext(ExitGuard);
  const [exit, setExit] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (guardRef)
      guardRef.current = () => {
        setExit(true);
        return true;
      };
    function unload(event: BeforeUnloadEvent) {
      if (!session.aborted && !leaving.current) event.preventDefault();
    }
    window.addEventListener("beforeunload", unload);
    return () => {
      if (guardRef) guardRef.current = null;
      window.removeEventListener("beforeunload", unload);
    };
  }, [guardRef, session]);
  return (
    <>
      <TextArea ref={field} label="Kısa not" readOnly value={note} autoFocus />
      <Dialog
        open={exit}
        onOpenChange={setExit}
        onRestore={() => field.current?.focus()}
        title="Çıkarsan formdaki metin silinecek."
      >
        <Button onClick={() => setExit(false)}>Nota dön</Button>
        <Button
          variant="risk"
          onClick={() => {
            if (guardRef) guardRef.current = null;
            leaving.current = true;
            history.back();
          }}
        >
          Notu bırak ve çık
        </Button>
      </Dialog>
    </>
  );
}

type TrialFields = z.infer<typeof trialSchema>;
function matches(current: Partial<TrialFields>, input: TrialInput) {
  return (
    current.note?.trim() === input.note &&
    current.outcome === input.outcome &&
    samePhoto(current, input)
  );
}

export function TrialForm({
  card,
  onSuccess,
  onCancel,
  setNote,
  onRefresh,
  onUncertain,
}: {
  card: Detail;
  onSuccess: (row: Trial) => void;
  onCancel: () => void;
  setNote?: (value: string) => void;
  onRefresh?: (detail: Detail) => void;
  /** Tells whether a sent trial still has an unknown result. */
  onUncertain?: (uncertain: boolean) => void;
}) {
  const api = useApi();
  const session = useSessionSignal();
  const [waiting, wait] = useRetryAfter();
  const busy = useRef(false);
  const leaving = useRef(false);
  const client = useQueryClient();
  const [conflict, setConflict] = useState<TrialInput | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const pending = useRef<TrialInput | null>(null);
  const {
    register,
    setValue,
    clearErrors,
    control,
    formState: { errors, isSubmitting, submitCount },
    handleSubmit,
    setError,
    getValues,
  } = useForm<TrialFields>({
    resolver: zodResolver(trialSchema),
    shouldFocusError: false,
  });
  const guardRef = useContext(ExitGuard);
  const current = useWatch({ control });
  const blocked = conflict && matches(current, conflict);
  function updatePhoto(fields: PhotoFields) {
    if (fields.photo !== getValues("photo")) {
      pending.current = null;
      setConflict(null);
    }
    clearErrors(["photo", "photo_equivalent", "photo_alt"]);
    setValue("photo", fields.photo);
    setValue("photo_equivalent", fields.photo_equivalent);
    setValue("photo_alt", fields.photo_alt);
  }
  function active() {
    return (
      !session.aborted &&
      !!form.current &&
      !leaving.current &&
      !unavailable(client, card.id)
    );
  }
  function dirty() {
    return !!(getValues("note") || getValues("photo"));
  }
  const [exit, setExit] = useState<"cancel" | "close" | null>(null);
  const previous = useRef<HTMLElement | null>(null);
  function warn(action: "cancel" | "close") {
    if (!dirty()) return false;
    previous.current = document.activeElement as HTMLElement;
    setExit(action);
    return true;
  }
  useEffect(() => {
    if (guardRef) guardRef.current = () => warn("close");
    function unload(event: BeforeUnloadEvent) {
      if (!session.aborted && !leaving.current && dirty())
        event.preventDefault();
    }
    window.addEventListener("beforeunload", unload);
    return () => {
      if (guardRef) guardRef.current = null;
      window.removeEventListener("beforeunload", unload);
    };
  });
  const focusGroup = () => form.current?.querySelector("input")?.focus();
  useEffect(() => {
    focusGroup();
  }, []);
  // Editing also changes errors. Move focus only when a submission finishes.
  useEffect(() => {
    if (submitCount && !session.aborted)
      form.current
        ?.querySelector<HTMLElement>('[aria-invalid="true"]')
        ?.focus();
  }, [submitCount, session]);
  return (
    <form
      noValidate
      ref={form}
      className="grid min-w-0 gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (busy.current || waiting || blocked || !active()) return;
        busy.current = true;
        void handleSubmit(async (values) => {
          if (!active()) return;
          if (!pending.current || !matches(values, pending.current)) {
            setConflict(null);
            const text = {
              outcome: values.outcome,
              note: values.note,
              request_id: crypto.randomUUID(),
            };
            pending.current = values.photo
              ? { ...text, ...photoUpload(values) }
              : text;
          }
          const input = pending.current;
          onUncertain?.(true);
          try {
            const trial = await api.submit(card.id, input);
            if (!active()) return;
            leaving.current = true;
            pending.current = null;
            onSuccess(trial);
          } catch (error) {
            if (!active()) return;
            const archived = await archivedDetail(client, api, card.id, error);
            if (!active()) return;
            if (archived) {
              onRefresh?.(archived);
              onUncertain?.(false);
              return;
            }
            if (removeInaccessible(client, card.id, error, true)) return;
            if (
              error instanceof ApiError &&
              [403, 409, 413, 422].includes(error.status)
            )
              onUncertain?.(false);
            if (error instanceof ApiError) wait(error.retryAfter);
            if (error instanceof ApiError && error.status === 413) {
              setError("photo", {
                message: "Fotoğraf en fazla 5 MB olabilir.",
              });
              return;
            }
            if (error instanceof ApiError && error.status === 422) {
              let general = !error.fields.length;
              for (const { field, code } of error.fields) {
                if (field === "note") {
                  setError(field, {
                    message:
                      code === "too_long"
                        ? "Notun en fazla 500 karakter olabilir."
                        : "Geçerli bir not yaz.",
                  });
                } else if (field === "outcome") {
                  setError(field, { message: "Geçerli bir sonuç seç." });
                } else if (field === "photo") {
                  setError(field, {
                    message: "Geçerli bir JPEG, PNG veya WebP seç.",
                  });
                } else if (input.photo && field === "photo_equivalent") {
                  setError(field, { message: "Bir yanıt seç." });
                } else if (input.photo && field === "photo_alt") {
                  setError(field, {
                    message:
                      "En fazla 350 karakterlik geçerli bir açıklama yaz.",
                  });
                } else general = true;
              }
              if (general)
                setError("root", {
                  message: "Form doğrulanamadı. Alanları kontrol et.",
                });
              return;
            }
            if (
              error instanceof ApiError &&
              (error.status === 409 || error.status === 403)
            ) {
              if (error.status === 409) setConflict(input);
              let message =
                error.status === 409
                  ? "Gönderim çakıştı. Notu, sonucu veya fotoğraf bilgilerini değiştir."
                  : "Paylaşım reddedildi.";
              try {
                const prior = client.getQueryData<BookmarkState>([
                  "bookmark",
                  card.id,
                ]);
                const detail = await readDetail(client, api, card.id);
                if (!active()) return;
                refreshDetail(client, detail, prior);
                onRefresh?.(detail);
              } catch (checkError) {
                if (
                  !active() ||
                  removeInaccessible(client, card.id, checkError)
                )
                  return;
                message += " Kartın güncel durumu doğrulanamadı.";
              }
              setError("root", { message });
              return;
            }
            if (error instanceof ApiError && error.status === 401) return;
            setError("root", {
              message:
                "Paylaşım sonucu doğrulanamadı. Aynı bilgilerle tekrar deneyebilirsin.",
            });
          }
        })(event).finally(() => {
          busy.current = false;
        });
      }}
    >
      <fieldset disabled={isSubmitting} className="grid min-w-0 gap-4">
        <Controller
          control={control}
          name="outcome"
          render={({ field }) => (
            <RadioGroup
              label="Nasıl sonuçlandı?"
              name={field.name}
              options={Object.entries(outcomes[card.category]).map(
                ([value, label]) => ({ value, label }),
              )}
              value={field.value}
              onChange={field.onChange}
              error={errors.outcome?.message}
              required
            />
          )}
        />
        <TextArea
          label="Kısa not"
          hint="Ne oldu, ikinci seferde neyi değiştirdin?"
          required
          {...register("note", {
            onChange: (event) => setNote?.(event.target.value),
          })}
          error={errors.note?.message}
        />
        <PhotoInput value={current} errors={errors} onChange={updatePhoto} />
      </fieldset>
      {errors.root && <p role="alert">{errors.root.message}</p>}
      <div className="flex flex-wrap gap-3">
        <Button
          type="submit"
          pending={isSubmitting}
          disabledReason={
            waiting
              ? "Yeniden göndermek için biraz bekle."
              : blocked
                ? "Yeni gönderim için notu, sonucu veya fotoğraf bilgilerini değiştir."
                : undefined
          }
        >
          Sonucu paylaş
        </Button>
        <Button
          onClick={() => {
            if (!warn("cancel")) onCancel();
          }}
        >
          Vazgeç
        </Button>
      </div>
      <Dialog
        open={!!exit}
        onOpenChange={(open) => {
          if (!open) setExit(null);
        }}
        onRestore={() => previous.current?.focus()}
        title={
          isSubmitting || errors.root
            ? current.photo
              ? "Paylaşım sonucu doğrulanamadı. Çıkarsan fotoğraf ve formdaki bilgiler silinecek."
              : "Paylaşım sonucu doğrulanamadı. Çıkarsan formdaki metin silinecek."
            : current.photo
              ? "Çıkarsan fotoğraf ve formdaki bilgiler silinecek."
              : "Notun paylaşılmadı. Çıkarsan silinecek."
        }
      >
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => setExit(null)}>Yazmaya devam et</Button>
          <Button
            variant="risk"
            onClick={() => {
              if (guardRef) guardRef.current = null;
              leaving.current = true;
              pending.current = null;
              setConflict(null);
              if (exit === "close") history.back();
              else onCancel();
            }}
          >
            {current.photo ? "Denemeyi bırak ve çık" : "Notu bırak ve çık"}
          </Button>
        </div>
      </Dialog>
    </form>
  );
}
