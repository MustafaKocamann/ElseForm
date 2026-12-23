"use client";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { queryClient, type InitialQuery } from "../lib/query-client";
import { ApiContext, type Api } from "../lib/queries";
import { createApi } from "../lib/api";
import { clearDraft } from "../lib/card-draft";
import { Button } from "../components/ui/Button";

const Login = createContext<{ tag?: string; signal: AbortSignal } | null>(null);

export function useSessionSignal() {
  const login = useContext(Login);
  if (!login) throw new Error("Oturum gerekli");
  return login.signal;
}

export function useDraftSession() {
  const login = useContext(Login);
  if (!login?.tag) throw new Error("Oturum gerekli");
  return { tag: login.tag, signal: login.signal };
}

type Props = { children: ReactNode } & (
  { session: InitialQuery; api?: never } | { api: Api; session?: never }
);
export function Providers(props: Props) {
  const previous = useRef(props.session?.tag);
  const [stale, setStale] = useState(false);
  useEffect(() => {
    if (previous.current && previous.current !== props.session?.tag) {
      const cleared = clearDraft(previous.current);
      queueMicrotask(() => setStale(!cleared));
    }
    previous.current = props.session?.tag;
  }, [props.session?.tag]);
  return (
    <Session key={props.session?.csrf} {...props}>
      {stale && (
        <p role="alert">
          Eski kart taslağı silinemedi. Önceki metin tarayıcıda kalabilir.
        </p>
      )}
      {props.children}
    </Session>
  );
}

function Session({ session, api, children }: Props) {
  const [client] = useState(() => queryClient(session));
  const [controller] = useState(() => new AbortController());
  const [state, setState] = useState<
    "active" | "hidden" | "offline" | "expired" | "cleanupFailed"
  >("active");
  const mounted = useRef(false);
  const verification = useRef<AbortController | null>(null);
  async function verify() {
    if (!session) return;
    verification.current?.abort();
    const check = new AbortController();
    verification.current = check;
    const response = await fetch("/api/me/cards", {
      headers: { "X-CSRF-Token": session.csrf },
      cache: "no-store",
      signal: check.signal,
    }).catch(() => null);
    if (check.signal.aborted || !mounted.current) return;
    if (response?.status === 401)
      setState(clearDraft(session.tag) ? "expired" : "cleanupFailed");
    else if (
      response?.ok &&
      response.headers.get("x-csrf-token") === session.csrf
    )
      location.reload();
    else setState("offline");
  }
  const [service] = useState(
    () => api ?? createApi(session.csrf, expire, controller.signal),
  );
  function expire() {
    if (controller.signal.aborted || !mounted.current) return;
    controller.abort();
    client.clear();
    setState(session && !clearDraft(session.tag) ? "cleanupFailed" : "expired");
  }
  useEffect(() => {
    if (state === "expired") location.replace("/invite");
    if (state === "cleanupFailed") location.replace("/invite?draft=stale");
  }, [state]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      verification.current?.abort();
      // React Strict Mode remounts effects synchronously.
      queueMicrotask(() => {
        if (mounted.current) return;
        controller.abort();
        client.clear();
      });
    };
  }, [client, controller]);
  useEffect(() => {
    if (!session) return;
    const channel = new BroadcastChannel("elseform-session");
    channel.onmessage = expire;
    function hide(event: PageTransitionEvent) {
      if (!event.persisted) return;
      verification.current?.abort();
      controller.abort();
      flushSync(() => setState("hidden"));
      client.clear();
    }
    function restore(event: PageTransitionEvent) {
      if (!event.persisted) return;
      if (navigator.onLine) void verify();
      else setState("offline");
    }
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", restore);
    return () => {
      channel.close();
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", restore);
    };
  });
  if (state === "offline")
    return <Button onClick={verify}>Oturum doğrulanamadı. Tekrar dene</Button>;
  if (state !== "active") return null;
  return (
    <QueryClientProvider client={client}>
      <Login value={{ tag: session?.tag, signal: controller.signal }}>
        <ApiContext value={service}>{children}</ApiContext>
      </Login>
    </QueryClientProvider>
  );
}
