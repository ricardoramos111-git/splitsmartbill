import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { 
  type InsertReceipt, 
  type InsertPerson, 
  type InsertItem, 
  type FullReceiptResponse 
} from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { getHostToken, removeHostToken, clearAllHostTokens, getMyPersonId } from "@/lib/host-utils";
import { offlineAwareFetch, getOfflineMessage } from "@/lib/queryClient";

function offlineErrorMessage(fallback: string): string {
  return getOfflineMessage() || fallback;
}

function cacheReceipt(id: number, data: any) {
  try {
    localStorage.setItem(`receipt_cache_${id}`, JSON.stringify(data));
  } catch {}
}

function getCachedReceipt(id: number): any | null {
  try {
    const cached = localStorage.getItem(`receipt_cache_${id}`);
    return cached ? JSON.parse(cached) : null;
  } catch {
    return null;
  }
}

// === Receipts ===

export function useReceipt(id: number) {
  return useQuery({
    queryKey: [api.receipts.get.path, id],
    queryFn: async () => {
      if (!navigator.onLine) {
        const cached = getCachedReceipt(id);
        if (cached) return cached;
        throw new Error("You're offline. No cached data available.");
      }
      const url = buildUrl(api.receipts.get.path, { id });
      const res = await fetch(url);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch receipt");
      const data = api.receipts.get.responses[200].parse(await res.json());
      cacheReceipt(id, data);
      return data;
    },
    refetchInterval: navigator.onLine ? 2000 : false,
    initialData: () => getCachedReceipt(id) || undefined,
  });
}

export function useCreateReceipt() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (data: InsertReceipt) => {
      const res = await offlineAwareFetch(api.receipts.create.path, {
        method: api.receipts.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create receipt");
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.receipts.list.path] });
    },
    onError: (err: Error) => {
      toast({
        title: "Error",
        description: offlineErrorMessage(err.message || "Could not create receipt. Please try again."),
        variant: "destructive",
      });
    },
  });
}

export function useAllReceipts() {
  return useQuery({
    queryKey: [api.receipts.list.path],
    queryFn: async () => {
      if (!navigator.onLine) {
        try {
          const cached = localStorage.getItem("receipts_list_cache");
          if (cached) return JSON.parse(cached);
        } catch {}
        throw new Error("You're offline. No cached data available.");
      }
      const res = await fetch(api.receipts.list.path);
      if (!res.ok) throw new Error("Failed to fetch receipts");
      const data = await res.json();
      try { localStorage.setItem("receipts_list_cache", JSON.stringify(data)); } catch {}
      return data;
    },
    staleTime: 30_000,
    placeholderData: () => {
      try {
        const cached = localStorage.getItem("receipts_list_cache");
        return cached ? JSON.parse(cached) : undefined;
      } catch { return undefined; }
    },
  });
}

export function useDeleteReceipt() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id }: { id: number }) => {
      const url = buildUrl(api.receipts.delete.path, { id });
      const headers: Record<string, string> = {};
      const token = getHostToken(id);
      if (token) headers["x-host-token"] = token;
      const res = await offlineAwareFetch(url, { method: "DELETE", headers });
      if (!res.ok) throw new Error("Failed to delete receipt");
      removeHostToken(id);
    },
    onSuccess: (_data, variables) => {
      const deletedId = variables.id;
      try {
        localStorage.removeItem(`receipt_cache_${deletedId}`);
        const cached = localStorage.getItem("receipts_list_cache");
        if (cached) {
          const list = JSON.parse(cached);
          if (Array.isArray(list)) {
            const updated = list.filter((r: any) => r.id !== deletedId);
            localStorage.setItem("receipts_list_cache", JSON.stringify(updated));
          }
        }
      } catch {}
      queryClient.invalidateQueries({ queryKey: [api.receipts.list.path] });
      toast({ title: "Receipt deleted" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: offlineErrorMessage(err.message), variant: "destructive" });
    },
  });
}

export function useDeleteAllReceipts() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (receiptIds: number[]) => {
      if (!navigator.onLine) {
        throw new Error(getOfflineMessage()!);
      }
      const successfullyDeleted: number[] = [];
      for (const id of receiptIds) {
        const url = buildUrl(api.receipts.delete.path, { id });
        const headers: Record<string, string> = {};
        const token = getHostToken(id);
        if (token) headers["x-host-token"] = token;
        const res = await offlineAwareFetch(url, { method: "DELETE", headers });
        if (res.ok) {
          removeHostToken(id);
          successfullyDeleted.push(id);
        }
      }
      return successfullyDeleted;
    },
    onSuccess: (successfullyDeleted, requestedIds) => {
      if (successfullyDeleted.length > 0) {
        const deletedSet = new Set(successfullyDeleted);
        try {
          for (const id of successfullyDeleted) {
            localStorage.removeItem(`receipt_cache_${id}`);
          }
          const cached = localStorage.getItem("receipts_list_cache");
          if (cached) {
            const list = JSON.parse(cached);
            if (Array.isArray(list)) {
              const updated = list.filter((r: any) => !deletedSet.has(r.id));
              localStorage.setItem("receipts_list_cache", JSON.stringify(updated));
            }
          }
        } catch {}
      }
      queryClient.invalidateQueries({ queryKey: [api.receipts.list.path] });
      const failedCount = requestedIds.length - successfullyDeleted.length;
      if (failedCount > 0 && successfullyDeleted.length > 0) {
        toast({ title: `${successfullyDeleted.length} deleted, ${failedCount} failed`, variant: "destructive" });
      } else if (failedCount > 0) {
        toast({ title: "Failed to delete receipts", variant: "destructive" });
      } else {
        toast({ title: "Receipts deleted" });
      }
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: offlineErrorMessage(err.message || "Could not delete receipts."), variant: "destructive" });
    },
  });
}

export function useUpdateReceipt() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...data }: { id: number; title?: string; tax?: number; serviceFee?: number; creditCardFeePercent?: number; creditCardFeeFlat?: number; creditCardFeeMode?: string; taxOnCcFee?: boolean; tipIncludedInFee?: boolean; hostPersonId?: number | null; tableTipAmount?: number; tableTipMode?: string; tableTipSplitMethod?: string; autoGratuity?: number }) => {
      const url = buildUrl(api.receipts.update.path, { id });
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const token = getHostToken(id);
      if (token) headers["x-host-token"] = token;
      const res = await offlineAwareFetch(url, {
        method: api.receipts.update.method,
        headers,
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update receipt");
      return res.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [api.receipts.get.path, variables.id] });
      queryClient.invalidateQueries({ queryKey: [api.receipts.list.path] });
      toast({ title: "Receipt updated" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: offlineErrorMessage(err.message || "Could not update receipt."), variant: "destructive" });
    },
  });
}

// === People ===

export function useAddPerson() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ receiptId, ...data }: InsertPerson) => {
      const url = buildUrl(api.people.create.path, { receiptId });
      const res = await offlineAwareFetch(url, {
        method: api.people.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to add person");
      return api.people.create.responses[201].parse(await res.json());
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [api.receipts.get.path, variables.receiptId] });
      toast({ title: "Person added", description: `${variables.name} joined the split.` });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: offlineErrorMessage(err.message || "Could not add person."), variant: "destructive" });
    },
  });
}

export function useUpdatePerson() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, receiptId, ...data }: { id: number; receiptId: number; paidStatus?: boolean; tipPercentage?: number; tipFixedAmount?: number; tipMode?: string }) => {
      const url = buildUrl(api.people.update.path, { id });
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const token = getHostToken(receiptId);
      if (token) headers["x-host-token"] = token;
      const myId = getMyPersonId(receiptId);
      if (myId) headers["x-person-id"] = String(myId);
      const res = await offlineAwareFetch(url, {
        method: api.people.update.method,
        headers,
        body: JSON.stringify(data),
      });
      if (res.status === 403) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || "Not authorized");
      }
      if (!res.ok) throw new Error("Failed to update person");
      return res.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [api.receipts.get.path, variables.receiptId] });
      queryClient.invalidateQueries({ queryKey: [api.receipts.list.path] });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: offlineErrorMessage(err.message || "Could not update person."), variant: "destructive" });
    },
  });
}

export function useDeletePerson() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, receiptId }: { id: number; receiptId: number }) => {
      const url = buildUrl(api.people.delete.path, { id });
      const res = await offlineAwareFetch(url, { method: api.people.delete.method });
      if (!res.ok) throw new Error("Failed to remove person");
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [api.receipts.get.path, variables.receiptId] });
      toast({ title: "Person removed" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: offlineErrorMessage(err.message || "Could not remove person."), variant: "destructive" });
    },
  });
}

// === Items ===

export function useAddItem() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ receiptId, ...data }: InsertItem) => {
      const url = buildUrl(api.items.create.path, { receiptId });
      const res = await offlineAwareFetch(url, {
        method: api.items.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to add item");
      return api.items.create.responses[201].parse(await res.json());
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [api.receipts.get.path, variables.receiptId] });
      toast({ title: "Item added", description: `${variables.name} added to the bill.` });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: offlineErrorMessage(err.message || "Could not add item."), variant: "destructive" });
    },
  });
}

export function useUpdateItem() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, receiptId, ...data }: { id: number; receiptId: number; name?: string; price?: number }) => {
      const url = buildUrl(api.items.update.path, { id });
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const token = getHostToken(receiptId);
      if (token) headers["x-host-token"] = token;
      const res = await offlineAwareFetch(url, {
        method: api.items.update.method,
        headers,
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update item");
      return res.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [api.receipts.get.path, variables.receiptId] });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: offlineErrorMessage(err.message || "Failed to update item"), variant: "destructive" });
    },
  });
}

export function useDeleteItem() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, receiptId }: { id: number; receiptId: number }) => {
      const url = buildUrl(api.items.delete.path, { id });
      const res = await offlineAwareFetch(url, { method: api.items.delete.method });
      if (!res.ok) throw new Error("Failed to remove item");
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [api.receipts.get.path, variables.receiptId] });
      toast({ title: "Item removed" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: offlineErrorMessage(err.message || "Could not remove item."), variant: "destructive" });
    },
  });
}

// === Assignments ===

export function useUpdateAssignments() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ itemId, receiptId, personIds, quantities }: { itemId: number; receiptId: number; personIds: number[]; quantities?: Record<string, number> }) => {
      const url = buildUrl(api.assignments.set.path, { itemId });
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const token = getHostToken(receiptId);
      if (token) headers["x-host-token"] = token;
      const myId = getMyPersonId(receiptId);
      if (myId) headers["x-person-id"] = String(myId);
      const res = await offlineAwareFetch(url, {
        method: api.assignments.set.method,
        headers,
        body: JSON.stringify({ personIds, quantities }),
      });
      if (!res.ok) throw new Error("Failed to update assignments");
      return res.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [api.receipts.get.path, variables.receiptId] });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: offlineErrorMessage(err.message || "Could not update assignments."), variant: "destructive" });
    },
  });
}
