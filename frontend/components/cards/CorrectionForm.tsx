import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSessionSignal } from "../../app/providers";
import { ApiError } from "../../lib/api";
import {
  correction,
  correctionSchema,
  type CardFields as Fields,
} from "../../lib/card-schema";
import { storedFields } from "../../lib/photo-schema";
import { useApi } from "../../lib/queries";
import type { AuthorCard } from "../../lib/types";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { useRetryAfter } from "../ui/PhotoInput";
import {
  CardFields,
  markRefused,
  useErrorFocus,
  useExitWarning,
} from "./CardFields";

/** Runs `go` at once, or after the author agrees to lose the changes. */
export type Leave = (trigger: HTMLElement, go: () => void) => void;

export function CorrectionForm({
  ref,
  card,
  src,
  onUncertain,
  onSaved,
  onClose,
}: {
  ref: Ref<Leave>;
  card: AuthorCard;
  src: string;
  /** Tells whether a sent correction still has an unknown result. */
  onUncertain: (uncertain: boolean) => void;
  onSaved: (card: AuthorCard, open: boolean) => void;
  onClose: () => void;
}) {
  const api = useApi();
  const signal = useSessionSignal();
  const node = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef<HTMLElement | null>(null);
  const leaving = useRef(false);
  const busy = useRef(false);
  const [waiting, wait] = useRetryAfter();
  const [locked, setLocked] = useState(false);
  const [message, setMessage] = useState("");
  const [exit, setExit] = useState<{ go: () => void } | null>(null);
  const [initial] = useState<Fields>(() => ({
    category: card.category,
    title: card.title,
    difference: card.difference,
    materials: card.materials ?? "",
    steps: card.steps,
    minutes: card.minutes?.toString() ?? "",
    ...storedFields(card),
  }));
  const form = useForm<Fields>({
    resolver: zodResolver(correctionSchema),
    defaultValues: initial,
    shouldFocusError: false,
  });
  const { isSubmitting } = form.formState;
  const values = useWatch({ control: form.control });
  const dirty = (Object.keys(initial) as (keyof Fields)[]).some(
    (name) => (values[name] ?? "") !== (initial[name] ?? ""),
  );
  useEffect(() => heading.current?.focus(), []);
  const leave: Leave = (trigger, go) => {
    if (!dirty) return go();
    previous.current = trigger;
    setExit({ go });
  };
  useImperativeHandle(ref, () => leave);
  useExitWarning(dirty, signal, leaving, (link) =>
    leave(link, () => window.location.assign(link.href)),
  );
  function active() {
    return !!node.current && !signal.aborted && !leaving.current;
  }
  useErrorFocus(node, form, active);
  async function submit(fields: Fields) {
    if (!active() || busy.current || waiting || locked) return;
    busy.current = true;
    setMessage("");
    onUncertain(true);
    try {
      const saved = await api.resubmit(
        card.id,
        correction(fields, card.submission),
      );
      if (signal.aborted) return;
      const open = active();
      if (open) {
        leaving.current = true;
        onUncertain(false);
      }
      onSaved(saved, open);
    } catch (error) {
      if (!active()) return;
      const status = error instanceof ApiError ? error.status : undefined;
      if (error instanceof ApiError) wait(error.retryAfter);
      if (status === 409 || status === 404) {
        setLocked(true);
        setMessage(
          "Kartın durumu değişti, zaten incelemede olabilir. Bu düzeltme gönderilemez. Formdan çıkınca liste yenilenir.",
        );
      } else if (
        error instanceof ApiError &&
        (status === 413 || status === 422)
      ) {
        onUncertain(false);
        if (!markRefused(error, form.setError))
          setMessage("Kart bilgileri doğrulanamadı.");
      } else if (status === 403) {
        onUncertain(false);
        setMessage("Bu düzeltmeyi gönderme iznin yok. Metnin formda duruyor.");
      } else if (status === 503)
        setMessage("Servis şu anda kullanılamıyor. Tekrar dene.");
      else
        setMessage(
          "Gönderim doğrulanamadı. Aynı bilgilerle tekrar gönderebilirsin.",
        );
    } finally {
      busy.current = false;
    }
  }
  return (
    <form
      noValidate
      autoComplete="off"
      ref={node}
      className="grid min-w-0 max-w-form gap-4"
      onSubmit={(event) => void form.handleSubmit(submit)(event)}
    >
      <h2 ref={heading} tabIndex={-1} className="font-serif text-card-title">
        Düzelt · {card.title}
      </h2>
      {card.reason && (
        <p className="whitespace-pre-wrap">Ret gerekçesi · {card.reason}</p>
      )}
      <fieldset className="grid min-w-0 gap-5" disabled={isSubmitting}>
        <CardFields form={form} values={values} stored={{ ...card, src }} />
        {message && <p role="alert">{message}</p>}
        <Button
          type="submit"
          pending={isSubmitting}
          disabledReason={
            locked
              ? "Bu düzeltme artık gönderilemez."
              : waiting
                ? "Yeniden göndermek için biraz bekle."
                : undefined
          }
        >
          Yeniden incelemeye gönder
        </Button>
        <Button onClick={(event) => leave(event.currentTarget, onClose)}>
          Vazgeç
        </Button>
      </fieldset>
      <Dialog
        open={!!exit}
        title="Düzeltmeden çıkılsın mı?"
        onOpenChange={(open) => {
          if (!open) setExit(null);
        }}
        onRestore={() => {
          // The updated row or the next form takes focus after this one closes.
          if (!leaving.current) previous.current?.focus();
        }}
      >
        <p>Çıkarsan formdaki değişiklikler silinecek.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button onClick={() => setExit(null)}>Yazmaya devam et</Button>
          <Button
            variant="risk"
            onClick={() => {
              if (!exit || signal.aborted || leaving.current) return;
              leaving.current = true;
              exit.go();
            }}
          >
            Değişiklikleri bırak
          </Button>
        </div>
      </Dialog>
    </form>
  );
}
