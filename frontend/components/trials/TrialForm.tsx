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
  removeInaccessible,
  unavailable,
  refreshDetail,
  type BookmarkState,
} from "../../lib/queries";
import { RadioGroup } from "../ui/RadioGroup";
import { Button } from "../ui/Button";
import { TextArea } from "../ui/TextArea";

export function LostNote({ note }: { note: string }) {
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
      event.preventDefault();
    }
    window.addEventListener("beforeunload", unload);
    return () => {
      if (guardRef) guardRef.current = null;
      window.removeEventListener("beforeunload", unload);
    };
  }, [guardRef]);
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
            history.back();
          }}
        >
          Notu bırak ve çık
        </Button>
      </Dialog>
    </>
  );
}

export function TrialForm({
  card,
  onSuccess,
  onCancel,
  setNote,
  onRefresh,
}: {
  card: Detail;
  onSuccess: (row: Trial) => void;
  onCancel: () => void;
  setNote?: (value: string) => void;
  onRefresh?: (detail: Detail) => void;
}) {
  const api = useApi();
  const client = useQueryClient();
  const [conflict, setConflict] = useState<TrialInput | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const pending = useRef<TrialInput | null>(null);
  const {
    register,
    control,
    formState: { errors, isSubmitting },
    handleSubmit,
    setError,
    getValues,
  } = useForm<Pick<TrialInput, "outcome" | "note">>({
    resolver: zodResolver(trialSchema),
    shouldFocusError: false,
  });
  const guardRef = useContext(ExitGuard);
  const current = useWatch({ control });
  const blocked =
    conflict &&
    current.note?.trim() === conflict.note &&
    current.outcome === conflict.outcome;
  const [exit, setExit] = useState<"cancel" | "close" | null>(null);
  const previous = useRef<HTMLElement | null>(null);
  function warn(action: "cancel" | "close") {
    if (!getValues("note")) return false;
    previous.current = document.activeElement as HTMLElement;
    setExit(action);
    return true;
  }
  useEffect(() => {
    if (guardRef) guardRef.current = () => warn("close");
    function unload(event: BeforeUnloadEvent) {
      if (getValues("note")) event.preventDefault();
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
  return (
    <form
      noValidate
      ref={form}
      className="grid min-w-0 gap-4"
      onSubmit={(event) =>
        handleSubmit(
          async (values) => {
            if (blocked || unavailable(client, card.id)) return;
            if (
              pending.current?.outcome !== values.outcome ||
              pending.current.note !== values.note
            )
              pending.current = { ...values, request_id: crypto.randomUUID() };
            const input = pending.current;
            try {
              const trial = await api.submit(card.id, input);
              if (!unavailable(client, card.id)) onSuccess(trial);
            } catch (error) {
              if (removeInaccessible(client, card.id, error, true)) return;
              if (error instanceof ApiError && error.status === 422) {
                let general = !error.fields.length;
                let focus: "note" | "outcome" | undefined;
                for (const { field, code } of error.fields) {
                  if (field === "note") {
                    setError(field, {
                      message:
                        code === "too_long"
                          ? "Notun en fazla 500 karakter olabilir."
                          : "Geçerli bir not yaz.",
                    });
                    focus ??= field;
                  } else if (field === "outcome") {
                    setError(field, { message: "Geçerli bir sonuç seç." });
                    focus = field;
                  } else general = true;
                }
                if (general)
                  setError("root", {
                    message: "Form doğrulanamadı. Alanları kontrol et.",
                  });
                if (focus === "outcome") focusGroup();
                else if (focus === "note")
                  form.current?.querySelector("textarea")?.focus();
                return;
              }
              if (
                error instanceof ApiError &&
                (error.status === 409 || error.status === 403)
              ) {
                if (error.status === 409) setConflict(input);
                let message =
                  error.status === 409
                    ? "Gönderim çakıştı. Notu veya sonucu değiştir."
                    : "Paylaşım reddedildi.";
                try {
                  const prior = client.getQueryData<BookmarkState>([
                    "bookmark",
                    card.id,
                  ]);
                  const detail = await api.detail(card.id);
                  if (unavailable(client, card.id)) return;
                  refreshDetail(client, detail, prior);
                  onRefresh?.(detail);
                } catch (checkError) {
                  if (removeInaccessible(client, card.id, checkError)) return;
                  message += " Kartın güncel durumu doğrulanamadı.";
                }
                setError("root", { message });
                return;
              }
              if (error instanceof ApiError && error.status === 401) return;
              setError("root", {
                message:
                  "Paylaşım sonucu doğrulanamadı. Aynı notla tekrar deneyebilirsin.",
              });
            }
          },
          (errors) =>
            errors.outcome
              ? focusGroup()
              : form.current?.querySelector("textarea")?.focus(),
        )(event)
      }
    >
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
      {errors.root && <p role="alert">{errors.root.message}</p>}
      <div className="flex flex-wrap gap-3">
        <Button
          type="submit"
          pending={isSubmitting}
          disabledReason={
            blocked
              ? "Yeni gönderim için notu veya sonucu değiştir."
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
            ? "Paylaşım sonucu doğrulanamadı. Çıkarsan formdaki metin silinecek."
            : "Notun paylaşılmadı. Çıkarsan silinecek."
        }
      >
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => setExit(null)}>Yazmaya devam et</Button>
          <Button
            variant="risk"
            onClick={() => {
              if (guardRef) guardRef.current = null;
              if (exit === "close") history.back();
              else onCancel();
            }}
          >
            Notu bırak ve çık
          </Button>
        </div>
      </Dialog>
    </form>
  );
}
