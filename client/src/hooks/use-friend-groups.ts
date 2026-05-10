import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getOwnerId } from "@/lib/host-utils";
import { useToast } from "@/hooks/use-toast";
import { offlineAwareFetch, getOfflineMessage } from "@/lib/queryClient";
import type { FriendGroupWithMembers } from "@shared/schema";

const GROUPS_KEY = "/api/friend-groups";

function offlineErrorMessage(fallback: string): string {
  return getOfflineMessage() || fallback;
}

export function useFriendGroups() {
  const ownerId = getOwnerId();
  return useQuery<FriendGroupWithMembers[]>({
    queryKey: [GROUPS_KEY],
    queryFn: async () => {
      const res = await fetch(GROUPS_KEY, {
        headers: { "x-owner-id": ownerId },
      });
      if (!res.ok) throw new Error("Failed to fetch groups");
      return res.json();
    },
  });
}

export function useCreateFriendGroup() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const ownerId = getOwnerId();

  return useMutation({
    mutationFn: async (name: string) => {
      const res = await offlineAwareFetch(GROUPS_KEY, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-owner-id": ownerId },
        body: JSON.stringify({ name, ownerId }),
      });
      if (!res.ok) throw new Error("Failed to create group");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [GROUPS_KEY] });
      toast({ title: "Group created" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: offlineErrorMessage(err.message || "Could not create group."), variant: "destructive" });
    },
  });
}

export function useUpdateFriendGroup() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const ownerId = getOwnerId();

  return useMutation({
    mutationFn: async ({ id, name }: { id: number; name: string }) => {
      const res = await offlineAwareFetch(`/api/friend-groups/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-owner-id": ownerId },
        body: JSON.stringify({ name }),
      });
      if (!res.ok) throw new Error("Failed to update group");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [GROUPS_KEY] });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: offlineErrorMessage(err.message || "Could not update group."), variant: "destructive" });
    },
  });
}

export function useDeleteFriendGroup() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const ownerId = getOwnerId();

  return useMutation({
    mutationFn: async (id: number) => {
      const res = await offlineAwareFetch(`/api/friend-groups/${id}`, {
        method: "DELETE",
        headers: { "x-owner-id": ownerId },
      });
      if (!res.ok) throw new Error("Failed to delete group");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [GROUPS_KEY] });
      toast({ title: "Group deleted" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: offlineErrorMessage(err.message || "Could not delete group."), variant: "destructive" });
    },
  });
}

export function useAddGroupMember() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const ownerId = getOwnerId();

  return useMutation({
    mutationFn: async ({ groupId, name }: { groupId: number; name: string }) => {
      const res = await offlineAwareFetch(`/api/friend-groups/${groupId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-owner-id": ownerId },
        body: JSON.stringify({ name }),
      });
      if (!res.ok) throw new Error("Failed to add member");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [GROUPS_KEY] });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: offlineErrorMessage(err.message || "Could not add member."), variant: "destructive" });
    },
  });
}

export function useRemoveGroupMember() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const ownerId = getOwnerId();

  return useMutation({
    mutationFn: async (id: number) => {
      const res = await offlineAwareFetch(`/api/friend-group-members/${id}`, {
        method: "DELETE",
        headers: { "x-owner-id": ownerId },
      });
      if (!res.ok) throw new Error("Failed to remove member");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [GROUPS_KEY] });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: offlineErrorMessage(err.message || "Could not remove member."), variant: "destructive" });
    },
  });
}
