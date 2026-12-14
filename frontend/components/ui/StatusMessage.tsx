import type { ReactNode } from "react";

const colors = {
  neutral: "text-muted-foreground",
  pending: "text-ef-accent",
  success: "text-success",
  error: "text-destructive",
};

export function StatusMessage({
  children,
  tone = "neutral",
  urgent = false,
}: {
  children: ReactNode;
  tone?: keyof typeof colors;
  urgent?: boolean;
}) {
  return (
    <p
      role={urgent ? "alert" : "status"}
      className={`text-meta ${colors[tone]}`}
    >
      {children}
    </p>
  );
}
