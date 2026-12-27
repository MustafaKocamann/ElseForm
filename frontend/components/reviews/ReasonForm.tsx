import { useRef, useState } from "react";
import { z } from "zod";
import { Button } from "../ui/Button";
import { TextArea } from "../ui/TextArea";

const reasonSchema = z
  .string()
  .trim()
  .min(1, "Gerekçeyi yaz.")
  .refine(
    (value) => !value.includes("\0") && Array.from(value).length <= 500,
    "En fazla 500 karakterlik geçerli bir gerekçe yaz.",
  );

/** Keeps the reason until the caller unmounts the form after a clear result. */
export function ReasonForm({
  action,
  hint,
  busy,
  error,
  autoFocus,
  onSubmit,
  onCancel,
}: {
  action: string;
  hint: string;
  busy: boolean;
  error: string;
  autoFocus?: boolean;
  onSubmit: (reason: string) => void;
  onCancel: () => void;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState<string>();
  return (
    <form
      noValidate
      autoComplete="off"
      className="grid min-w-0 max-w-form gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (busy) return;
        const result = reasonSchema.safeParse(reason);
        setProblem(result.error?.issues[0].message);
        if (result.success) onSubmit(result.data);
        else field.current?.focus();
      }}
    >
      <TextArea
        ref={field}
        label="Gerekçe"
        hint={hint}
        required
        autoFocus={autoFocus}
        readOnly={busy}
        value={reason}
        onChange={(event) => {
          setReason(event.target.value);
          setProblem(undefined);
        }}
        error={problem}
      />
      {error && <p role="alert">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <Button aria-disabled={busy} onClick={() => !busy && onCancel()}>
          Vazgeç
        </Button>
        <Button type="submit" variant="risk" aria-disabled={busy}>
          {busy ? "Gönderiliyor…" : action}
        </Button>
      </div>
    </form>
  );
}
