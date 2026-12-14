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
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { trialSchema, outcomes } from "../../lib/trial-schema";
import type { Detail, Trial, TrialInput } from "../../lib/types";
import { useApi } from "../../lib/queries";
import { RadioGroup } from "../ui/RadioGroup";
import { Button } from "../ui/Button";
import { TextArea } from "../ui/TextArea";

export function TrialForm({
  card,
  onSuccess,
  onCancel,
}: {
  card: Detail;
  onSuccess: (row: Trial) => void;
  onCancel: () => void;
}) {
  const api = useApi();
  const form = useRef<HTMLFormElement>(null);
  const pending = useRef<TrialInput | null>(null);
  const {
    register,
    control,
    formState: { errors, isSubmitting },
    handleSubmit,
    setError,
    getValues,
  } = useForm<Omit<TrialInput, "request_id">>({
    resolver: zodResolver(trialSchema),
    shouldFocusError: false,
  });
  const guardRef = useContext(ExitGuard);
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
            if (
              pending.current?.outcome !== values.outcome ||
              pending.current.note !== values.note
            )
              pending.current = { ...values, request_id: crypto.randomUUID() };
            try {
              const trial = await api.submit(card.id, pending.current);
              onSuccess(trial);
            } catch {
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
        {...register("note")}
        error={errors.note?.message}
      />
      {errors.root && <p role="alert">{errors.root.message}</p>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" pending={isSubmitting}>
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
