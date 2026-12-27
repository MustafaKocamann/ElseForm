"use client";
import { useEffect, useState, useRef } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useDraftSession } from "../../app/providers";
import {
  readDraft,
  saveDraft,
  clearDraft,
  type CardDraft,
} from "../../lib/card-draft";
import {
  cardSchema,
  submission,
  type CardFields as Fields,
} from "../../lib/card-schema";
import { statuses, type CardInput, type AuthorCard } from "../../lib/types";
import { useApi } from "../../lib/queries";
import { ApiError } from "../../lib/api";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { useRetryAfter } from "../ui/PhotoInput";
import {
  CardFields,
  markRefused,
  useErrorFocus,
  useExitWarning,
} from "./CardFields";

const empty: CardDraft = {
  category: "",
  title: "",
  materials: "",
  difference: "",
  steps: "",
  minutes: "",
};
const confirmations = {
  pending: "Kartın incelemede. Onaylanınca Keşfet’te görünecek.",
  published: "Kartın alındı.",
  rejected: "Kartın reddedildi. Gerekçesi Kartlarım’da.",
  archived: "Kartın arşivde. Geçmişi Kartlarım’da.",
};
const conflict =
  "Bu gönderim başka bir içerikle çakıştı. Kartlarım’ı kontrol et veya içeriği değiştir.";

export function CardForm() {
  const { tag, signal } = useDraftSession();
  const api = useApi();
  const form = useRef<HTMLFormElement>(null);
  const pending = useRef<CardInput | undefined>(undefined);
  const blocked = useRef(false);
  const leaving = useRef(false);
  const busy = useRef(false);
  const [exit, setExit] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const previous = useRef<HTMLElement | null>(null);
  const [waiting, wait] = useRetryAfter();

  const [status, setStatus] = useState<AuthorCard["status"]>();
  const [message, setMessage] = useState("");
  const [restored, setRestored] = useState(false);
  const [unsaved, setUnsaved] = useState(false);
  const [stale, setStale] = useState(false);
  const fields = useForm<Fields>({
    resolver: zodResolver(cardSchema),
    defaultValues: empty,
    shouldFocusError: false,
  });
  const {
    handleSubmit,
    control,
    getValues,
    reset,
    setError,
    formState: { isSubmitting },
  } = fields;
  const current = useWatch({ control });
  useEffect(() => {
    const result = readDraft(tag);
    reset(result.draft ?? empty);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- The draft exists only in this browser, so it is read after hydration.
    setRestored(!!result.draft);
    setReady(true);
    setUnsaved(result.unavailable);
    setStale(result.cleanupFailed);
  }, [tag, reset]);
  function save() {
    if (signal.aborted || leaving.current) return;
    const result = saveDraft(tag, getValues());
    setUnsaved(!result.saved);
    setStale(result.cleanupFailed);
  }
  function clear() {
    setStale(!clearDraft(tag));
    setRestored(false);
    setUnsaved(false);
    pending.current = undefined;
    blocked.current = false;
    reset(empty);
    setMessage("");
  }
  const textAtRisk =
    unsaved &&
    Object.keys(empty).some((name) => current[name as keyof CardDraft]);
  const risk = !!current.photo || textAtRisk;
  useExitWarning(risk && !status, signal, leaving, (link) => {
    previous.current = link;
    setExit(link.href);
  });
  function active() {
    return !!form.current && !signal.aborted && !leaving.current;
  }
  useErrorFocus(form, fields, active);
  async function submit(values: Fields) {
    if (!active() || busy.current || waiting) return;
    const input = submission(values, pending.current);
    if (blocked.current && input === pending.current) {
      setMessage(conflict);
      return;
    }
    blocked.current = false;
    busy.current = true;
    pending.current = input;
    setMessage("");
    try {
      const card = await api.createCard(input);
      if (!active()) return;
      leaving.current = true;
      clear();
      setStatus(card.status);
    } catch (error) {
      if (!active()) return;
      if (error instanceof ApiError) {
        wait(error.retryAfter);
        if (error.status === 409) {
          blocked.current = true;
          setMessage(conflict);
          return;
        }
        if (error.status === 413 || error.status === 422) {
          if (markRefused(error, setError)) return;
          setMessage("Kart bilgileri doğrulanamadı.");
          return;
        }
        if (error.status === 403) {
          setMessage("Bu kartı gönderme iznin yok. Metnin formda duruyor.");
          return;
        }
        if (error.status === 503) {
          setMessage("Servis şu anda kullanılamıyor. Tekrar dene.");
          return;
        }
      }
      setMessage(
        "Gönderim doğrulanamadı. Kartlarım’ı kontrol et veya tekrar dene.",
      );
    } finally {
      busy.current = false;
    }
  }
  const warning = stale && (
    <div role="alert">
      Eski taslak silinemedi. Bu oturumda eski metin geri gelebilir.
      <Button onClick={() => setStale(!clearDraft(tag))}>
        Eski taslağı tekrar sil
      </Button>
    </div>
  );
  if (status)
    return (
      <section className="mx-auto grid max-w-form gap-4">
        <h1
          tabIndex={-1}
          ref={(node) => {
            node?.focus();
          }}
        >
          {statuses[status]}
        </h1>
        <p role="status">{confirmations[status]}</p>
        {warning}
        <a className="inline-flex min-h-11 items-center" href="/mine">
          Kartlarım
        </a>
      </section>
    );
  return (
    <form
      noValidate
      autoComplete="off"
      ref={form}
      className="mx-auto grid min-w-0 max-w-form gap-4"
      onSubmit={(event) => void handleSubmit(submit)(event)}
      onChange={(event) => {
        if (
          event.target instanceof HTMLElement &&
          Object.hasOwn(empty, event.target.getAttribute("name") ?? "")
        )
          save();
      }}
    >
      <h1>Paylaş</h1>
      {restored && (
        <p role="status">
          Metnin geri geldi. Fotoğrafı yeniden seç. Önceki gönderimini
          doğrulamak için <a href="/mine">Kartlarım</a> sayfasını kontrol et.
        </p>
      )}
      {unsaved && (
        <p role="alert">
          Taslak kaydedilemiyor. Sayfayı yenilersen veya çıkarsan metnin
          silinebilir.
        </p>
      )}
      {warning}
      <fieldset
        className="grid min-w-0 gap-5"
        disabled={!ready || isSubmitting}
      >
        <CardFields form={fields} values={current} />
        {message && <p role="alert">{message}</p>}
        <Button
          type="submit"
          pending={isSubmitting}
          disabledReason={
            waiting ? "Yeniden göndermek için biraz bekle." : undefined
          }
        >
          İncelemeye gönder
        </Button>
        <Button
          variant="risk"
          onClick={(event) => {
            previous.current = event.currentTarget;
            setExit("discard");
          }}
        >
          Taslağı sil
        </Button>
      </fieldset>
      <Dialog
        open={exit !== null}
        title={
          exit === "discard" ? "Taslak silinsin mi?" : "Sayfadan çıkılsın mı?"
        }
        onOpenChange={(open) => {
          if (!open) setExit(null);
        }}
        onRestore={() => {
          // The confirmation or the next page takes focus after the form closes.
          if (!leaving.current) previous.current?.focus();
        }}
      >
        <p>
          {exit === "discard" || textAtRisk
            ? "Formdaki metin ve seçilen fotoğraf silinecek."
            : "Metnin saklanacak. Fotoğrafı yeniden seçmen gerekecek."}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button onClick={() => setExit(null)}>Yazmaya devam et</Button>
          <Button
            variant="risk"
            onClick={() => {
              if (!exit || signal.aborted || leaving.current) return;
              setExit(null);
              if (exit === "discard") {
                clear();
                return;
              }
              leaving.current = true;
              pending.current = undefined;
              reset(empty);
              window.location.assign(exit);
            }}
          >
            {exit === "discard" || textAtRisk
              ? "Taslağı bırak ve çık"
              : "Fotoğrafı bırak ve çık"}
          </Button>
        </div>
      </Dialog>
    </form>
  );
}
