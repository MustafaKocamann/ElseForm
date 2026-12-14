"use client";

import { useEffect, useState } from "react";
import { AppShell } from "../components/layout/AppShell";
import { Button } from "../components/ui/Button";
import { StatusMessage } from "../components/ui/StatusMessage";
import { checkHealth } from "../lib/api";

export default function Home() {
  const [healthy, setHealthy] = useState<boolean | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    checkHealth().then((healthy) => {
      if (active) {
        setHealthy(healthy);
      }
    });
    return () => {
      active = false;
    };
  }, [attempt]);

  return (
    <AppShell current="/">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1>Keşfet</h1>
        <Button
          aria-disabled={healthy === null}
          onClick={() => {
            if (healthy === null) return;
            setHealthy(null);
            setAttempt((n) => n + 1);
          }}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M17 8a7 7 0 1 0-1 6M17 3v5h-5" />
          </svg>
          Yenile
        </Button>
      </div>
      <section className="mt-8 grid justify-items-center gap-3 bg-card px-4 py-12 text-center">
        <h2 className="text-section">Kart akışı henüz açılmadı</h2>
        <p className="text-muted-foreground">
          Paylaş, Kaydedilenler ve Kartlarım bölümleri henüz kullanıma açık
          değil.
        </p>
        <StatusMessage
          tone={healthy === null ? "pending" : healthy ? "success" : "error"}
        >
          {healthy === null
            ? "Bağlantı kontrol ediliyor…"
            : healthy
              ? "Bağlantı hazır."
              : "Bağlantı kurulamadı."}
        </StatusMessage>
      </section>
    </AppShell>
  );
}
