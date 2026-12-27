import { QueryClient } from "@tanstack/react-query";
export type InitialQuery = {
  csrf: string;
  tag: string;
  reviewer?: true;
} & (
  | {
      key: readonly unknown[];
      value: unknown;
      updatedAt: number;
    }
  | { key?: never }
);

export function queryClient(initial?: InitialQuery) {
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: Infinity,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
      },
    },
  });
  if (initial?.key)
    client.setQueryData(initial.key, initial.value, {
      updatedAt: initial.updatedAt,
    });
  return client;
}
