import { useId, type ComponentProps } from "react";

type ButtonProps = Omit<ComponentProps<"button">, "disabled"> & {
  variant?: "primary" | "risk";
  pending?: boolean;
  disabledReason?: string;
};

export function Button({
  children,
  type = "button",
  variant = "primary",
  pending,
  disabledReason,
  className = "",
  ...props
}: ButtonProps) {
  const reasonId = useId();
  return (
    <>
      <button
        type={type}
        className={`button button-${variant} ${className}`}
        disabled={pending || !!disabledReason}
        aria-describedby={disabledReason ? reasonId : undefined}
        {...props}
      >
        {pending ? "Gönderiliyor…" : children}
      </button>
      {disabledReason && (
        <p id={reasonId} className="text-meta text-muted-foreground">
          {disabledReason}
        </p>
      )}
    </>
  );
}
