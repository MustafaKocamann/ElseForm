import type { ComponentProps } from "react";
import { Field, type FieldProps } from "./Field";

export function TextArea({
  label,
  id,
  hint,
  error,
  ...props
}: FieldProps & ComponentProps<"textarea">) {
  return (
    <Field label={label} id={id} hint={hint} error={error}>
      {(attributes) => <textarea {...props} {...attributes} />}
    </Field>
  );
}
