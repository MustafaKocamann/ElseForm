"use client";
import { useState, useRef, useEffect } from "react";
import { Button } from "../ui/Button";
import { TextField } from "../ui/TextField";
import { StatusMessage } from "../ui/StatusMessage";

export function InviteGate() {
  const token = useRef("");
  const [state, set] = useState<
    "loading" | "ready" | "sending" | "error" | "invalid"
  >("loading");
  useEffect(() => {
    const value = location.hash.slice(1);
    if (value) token.current = value;
    history.replaceState(null, "", "/invite");
    const ready = !!token.current;
    queueMicrotask(() => set(ready ? "ready" : "invalid"));
  }, []);
  if (state === "loading")
    return <StatusMessage>Davet açılıyor…</StatusMessage>;
  if (state === "invalid")
    return (
      <StatusMessage>
        Bu bağlantı geçerli değil. Pilot sorumlusundan yeni bağlantı iste.
      </StatusMessage>
    );
  return (
    <form
      className="grid min-w-0 gap-4"
      onSubmit={async (event) => {
        event.preventDefault();
        if (state === "sending") return;
        const name = new FormData(event.currentTarget).get("name");
        set("sending");
        try {
          const response = await fetch("/api/invites/accept", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token: token.current, name }),
            cache: "no-store",
          });
          if (!response.ok) {
            set(response.status === 410 ? "invalid" : "error");
            return;
          }
          token.current = "";
          const channel = new BroadcastChannel("elseform-session");
          channel.postMessage("changed");
          channel.close();
          location.replace("/");
        } catch {
          set("error");
        }
      }}
    >
      <TextField
        label="Görünen ad"
        name="name"
        autoComplete="nickname"
        required
        pattern=".*\S.*"
        hint="Daha önce katıldıysan önceki adın korunur."
      />
      <Button type="submit" pending={state === "sending"}>
        Daveti kabul et
      </Button>
      {state === "error" && (
        <StatusMessage tone="error">
          Davet doğrulanamadı. Bağlantını kontrol edip tekrar dene.
        </StatusMessage>
      )}
    </form>
  );
}
