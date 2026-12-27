import type { NavigationProps } from "../components/layout/Navigation";
import type { InitialQuery } from "./query-client";

/** Lists the links beside Keşfet. Only the API decides who may open them. */
export function destinations(
  session: InitialQuery | null,
): NonNullable<NavigationProps["available"]> {
  if (!session) return ["/saved"];
  return [
    "/saved",
    "/cards/new",
    "/mine",
    ...(session.reviewer ? (["/review"] as const) : []),
  ];
}
