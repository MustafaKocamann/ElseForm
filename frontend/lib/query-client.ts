import { QueryClient } from "@tanstack/react-query";
export type InitialQuery = {
  csrf: string;
  key: readonly unknown[];
  value: unknown;
  updatedAt: number;
};

export function queryClient(initial?: InitialQuery) {
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: Infinity,
        gcTime: 0,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
      },
    },
  });
  if (initial)
    client.setQueryData(initial.key, initial.value, {
      updatedAt: initial.updatedAt,
    });
  return client;
}
