"use client";
import { useState, useRef, useEffect } from "react";
import { Button } from "../ui/Button";
import { TextField } from "../ui/TextField";
import { StatusMessage } from "../ui/StatusMessage";
import { draftSnapshot, removeSnapshot } from "../../lib/card-draft";

export function InviteGate() {
  const token = useRef("");
  const form = useRef<HTMLFormElement>(null);
  const verification = useRef<AbortController | null>(null);
  const [stale, setStale] = useState(false);
  const [state, set] = useState<
    "loading" | "ready" | "sending" | "error" | "invalid" | "accepted"
  >("loading");
  useEffect(() => {
    const check = new AbortController();
    verification.current = check;
    const snapshot = draftSnapshot();
    if (
      snapshot === undefined ||
      new URLSearchParams(location.search).get("draft") === "stale"
    )
      queueMicrotask(() => setStale(true));
    if (snapshot != null) {
      void fetch("/api/me/cards", { cache: "no-store", signal: check.signal })
        .then((response) => {
          if (!check.signal.aborted && response.status === 401)
            setStale(!removeSnapshot(snapshot));
        })
        .catch(() => {
          // A failed check does not prove that the session ended.
        });
    }
    function readInvitation() {
      const value = location.hash.slice(1);
      if (value) {
        token.current = value;
        form.current?.reset();
      }
      history.replaceState(null, "", "/invite");
      const next = token.current ? "ready" : "invalid";
      queueMicrotask(() =>
        set((current) => (current === "sending" ? current : next)),
      );
    }
    readInvitation();
    window.addEventListener("hashchange", readInvitation);
    return () => {
      check.abort();
      window.removeEventListener("hashchange", readInvitation);
    };
  }, []);
  const warning = stale && (
    <StatusMessage tone="error">
      Eski kart taslağı silinemedi. Bu sekmeyi kapatana kadar önceki metin
      tarayıcıda kalabilir.
    </StatusMessage>
  );
  if (state === "accepted")
    return (
      <>
        {warning}
        <Button onClick={() => location.replace("/")}>Keşfe devam et</Button>
      </>
    );
  if (state === "loading")
    return <StatusMessage>Davet açılıyor…</StatusMessage>;
  if (state === "invalid")
    return (
      <>
        {warning}
        <StatusMessage>
          Bu bağlantı geçerli değil. Pilot sorumlusundan yeni bağlantı iste.
        </StatusMessage>
      </>
    );
  return (
    <form
      ref={form}
      className="grid min-w-0 gap-4"
      onSubmit={async (event) => {
        event.preventDefault();
        if (state === "sending") return;
        const submitted = token.current;
        const check = verification.current;
        const snapshot = draftSnapshot();
        const name = new FormData(event.currentTarget).get("name");
        set("sending");
        try {
          const response = await fetch("/api/invites/accept", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token: submitted, name }),
            cache: "no-store",
          });
          if (!response.ok) {
            if (check?.signal.aborted) return;
            if (submitted !== token.current) set("ready");
            else if (response.status === 410) {
              token.current = "";
              set("invalid");
            } else set("error");
            return;
          }
          const active = !check?.signal.aborted;
          check?.abort();
          const cleared = removeSnapshot(snapshot);
          const channel = new BroadcastChannel("elseform-session");
          channel.postMessage("changed");
          channel.close();
          if (!active) return;
          token.current = "";
          if (cleared) location.replace("/");
          else {
            setStale(true);
            set("accepted");
          }
        } catch {
          if (!check?.signal.aborted)
            set(submitted === token.current ? "error" : "ready");
        }
      }}
    >
      {warning}
      <TextField
        label="Görünen ad"
        name="name"
        autoComplete="nickname"
        required
        pattern=".*\S.*"
        hint="Daha önce katıldıysan önceki adın korunur."
      />
      <p>
        Pilot boyunca hangi kartları ilk ne zaman açtığın, fikri değerlendirmek
        için kaydedilir.
      </p>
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
