import { cookies } from "next/headers";
import { createHash } from "node:crypto";
import { redirect } from "next/navigation";
import type { InitialQuery } from "./query-client";

export async function initialQuery(
  path: string,
  key?: readonly unknown[],
): Promise<InitialQuery | null> {
  const token = (await cookies()).get("elseform")?.value;
  if (!token) {
    if (key?.[0] === "cards") return null;
    redirect("/invite");
  }
  const origin = process.env.API_ORIGIN ?? "http://127.0.0.1:8000";
  let response;
  try {
    response = await fetch(origin + "/api" + path, {
      cache: "no-store",
      headers: { cookie: "elseform=" + encodeURIComponent(token) },
    });
  } catch (error) {
    if (path === "/me/cards") return null;
    throw error;
  }
  if (response.status === 401) redirect("/invite");
  if (response.status === 404 || response.status === 403) return null;
  const csrf = response.headers.get("x-csrf-token");
  if (!response.ok || !csrf) {
    if (path === "/me/cards") return null;
    throw new Error("Kartlar yüklenemedi.");
  }
  const data = await response.json().catch((error: unknown) => {
    if (path === "/me/cards") return null;
    throw error;
  });
  if (path === "/me/cards" && !Array.isArray(data?.items)) return null;
  const tag = createHash("sha256")
    .update("elseform.card-draft.v1:" + csrf)
    .digest("hex");
  const session: { csrf: string; tag: string; reviewer?: true } = { csrf, tag };
  if (response.headers.get("x-reviewer") === "1") session.reviewer = true;
  if (!key) return session;
  return {
    ...session,
    key,
    value: key[0] === "card" ? data : { pageParams: [null], pages: [data] },
    updatedAt: Date.now(),
  };
}
