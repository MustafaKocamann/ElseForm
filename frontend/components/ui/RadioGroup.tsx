import { useId, type ChangeEventHandler } from "react";

type RadioGroupProps = {
  label: string;
  name: string;
  options: readonly { label: string; value: string }[];
  value?: string;
  onChange?: ChangeEventHandler<HTMLInputElement>;
  error?: string;
  required?: boolean;
};

export function RadioGroup(props: RadioGroupProps) {
  const { label, name, options, value, onChange, error, required } = props;
  // An explicit undefined clears the selection. Only an omitted value is native.
  const controlled = "value" in props;
  const errorId = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-control">{label}</legend>
      <div className="flex flex-wrap gap-3">
        {options.map((option) => (
          <label key={option.value} className="choice">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={controlled ? option.value === value : undefined}
              onChange={onChange}
              required={required}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
            />
            {option.label}
          </label>
        ))}
      </div>
      {error && (
        <p id={errorId} className="mt-2 text-meta text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}
