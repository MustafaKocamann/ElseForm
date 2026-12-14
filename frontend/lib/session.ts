import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { InitialQuery } from "./query-client";

export async function initialQuery(
  path: string,
  key: readonly unknown[],
): Promise<InitialQuery | null> {
  const token = (await cookies()).get("elseform")?.value;
  if (!token) {
    if (key[0] === "cards") return null;
    redirect("/invite");
  }
  const origin = process.env.API_ORIGIN ?? "http://127.0.0.1:8000";
  const response = await fetch(origin + "/api" + path, {
    cache: "no-store",
    headers: { cookie: "elseform=" + encodeURIComponent(token) },
  });
  if (response.status === 401) redirect("/invite");
  if (response.status === 404 || response.status === 403) return null;
  const csrf = response.headers.get("x-csrf-token");
  if (!response.ok || !csrf) throw new Error("Kartlar yüklenemedi.");
  const data = await response.json();
  return {
    csrf,
    key,
    value: key[0] === "card" ? data : { pageParams: [null], pages: [data] },
    updatedAt: Date.now(),
  };
}
