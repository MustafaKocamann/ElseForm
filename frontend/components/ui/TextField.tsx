import type { ComponentProps } from "react";
import { Field, type FieldProps } from "./Field";

export function TextField({
  label,
  id,
  hint,
  error,
  ...props
}: FieldProps & ComponentProps<"input">) {
  return (
    <Field label={label} id={id} hint={hint} error={error}>
      {(attributes) => <input {...props} {...attributes} />}
    </Field>
  );
}
