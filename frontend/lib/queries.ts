import { createContext, useContext } from "react";
import type { createApi } from "./api";

export type Api = ReturnType<typeof createApi>;
export const ApiContext = createContext<Api | null>(null);
export function useApi() {
  const api = useContext(ApiContext);
  if (!api) throw new Error("Oturum gerekli");
  return api;
}
