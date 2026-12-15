"use client";
import { QueryClientProvider } from "@tanstack/react-query";
import { useState, useEffect, type ReactNode } from "react";
import { queryClient, type InitialQuery } from "../lib/query-client";
import { ApiContext, type Api } from "../lib/queries";
import { createApi } from "../lib/api";

type Props = { children: ReactNode } & (
  { session: InitialQuery; api?: never } | { api: Api; session?: never }
);
export function Providers(props: Props) {
  return <Session key={props.session?.csrf} {...props} />;
}

function Session({ session, api, children }: Props) {
  const [client] = useState(() => queryClient(session));
  const [controller] = useState(() => new AbortController());
  const [expired, setExpired] = useState(false);
  const [service] = useState(
    () => api ?? createApi(session.csrf, expire, controller.signal),
  );
  function expire() {
    if (controller.signal.aborted) return;
    controller.abort();
    client.clear();
    setExpired(true);
  }
  useEffect(() => {
    if (expired) location.replace("/invite");
  }, [expired]);
  useEffect(() => {
    if (!session) return;
    const channel = new BroadcastChannel("elseform-session");
    channel.onmessage = expire;
    function restore(event: PageTransitionEvent) {
      if (event.persisted) expire();
    }
    window.addEventListener("pageshow", restore);
    return () => {
      channel.close();
      window.removeEventListener("pageshow", restore);
    };
  });
  if (expired) return null;
  return (
    <QueryClientProvider client={client}>
      <ApiContext value={service}>{children}</ApiContext>
    </QueryClientProvider>
  );
}
