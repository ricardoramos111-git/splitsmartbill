import { QueryClient, QueryFunction } from "@tanstack/react-query";

const OFFLINE_MESSAGE = "You're offline. Please check your connection and try again.";

export function getOfflineMessage(): string | null {
  return navigator.onLine ? null : OFFLINE_MESSAGE;
}

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  if (!navigator.onLine) {
    throw new Error(OFFLINE_MESSAGE);
  }

  try {
    const res = await fetch(url, {
      method,
      headers: data ? { "Content-Type": "application/json" } : {},
      body: data ? JSON.stringify(data) : undefined,
      credentials: "include",
    });

    await throwIfResNotOk(res);
    return res;
  } catch (error) {
    if (!navigator.onLine) {
      throw new Error(OFFLINE_MESSAGE);
    }
    throw error;
  }
}

export async function offlineAwareFetch(
  url: string,
  options?: RequestInit,
): Promise<Response> {
  if (!navigator.onLine) {
    throw new Error(OFFLINE_MESSAGE);
  }

  try {
    const res = await fetch(url, options);
    return res;
  } catch (error) {
    if (!navigator.onLine) {
      throw new Error(OFFLINE_MESSAGE);
    }
    throw error;
  }
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    try {
      const res = await fetch(queryKey.join("/") as string, {
        credentials: "include",
      });

      if (unauthorizedBehavior === "returnNull" && res.status === 401) {
        return null;
      }

      await throwIfResNotOk(res);
      return await res.json();
    } catch (error) {
      if (!navigator.onLine) {
        throw new Error("You're offline. Showing cached data if available.");
      }
      throw error;
    }
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
