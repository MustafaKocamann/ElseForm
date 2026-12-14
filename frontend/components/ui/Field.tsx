import { useId, type ReactNode } from "react";

export type FieldProps = {
  label: string;
  id?: string;
  hint?: string;
  error?: string;
};

type FieldAttributes = {
  id: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
};

export function Field({
  label,
  id,
  hint,
  error,
  children,
}: FieldProps & {
  children: (attributes: FieldAttributes) => ReactNode;
}) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const hintId = hint && `${fieldId}-hint`;
  const errorId = error && `${fieldId}-error`;
  return (
    <div className="field grid min-w-0 gap-2">
      <label className="text-control" htmlFor={fieldId}>
        {label}
      </label>
      {hint && (
        <p id={hintId} className="text-meta text-muted-foreground">
          {hint}
        </p>
      )}
      {children({
        id: fieldId,
        "aria-describedby":
          [hintId, errorId].filter(Boolean).join(" ") || undefined,
        "aria-invalid": error ? true : undefined,
      })}
      {error && (
        <p id={errorId} className="text-meta text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
