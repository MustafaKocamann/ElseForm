"use client";

import { useEffect, useState } from "react";
import { checkHealth } from "../lib/api";

export default function Home() {
  const [message, setMessage] = useState("Bağlantı kontrol ediliyor…");

  useEffect(() => {
    let active = true;
    checkHealth().then((healthy) => {
      if (active) {
        setMessage(healthy ? "Bağlantı hazır." : "Bağlantı kurulamadı.");
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main>
      <h1>ElseForm</h1>
      <p role="status">{message}</p>
    </main>
  );
}
