import { useState, useRef } from "react";
import { useFriendGroups, useCreateFriendGroup, useAddGroupMember, useUpdateFriendGroup, useDeleteFriendGroup, useRemoveGroupMember } from "@/hooks/use-friend-groups";
import { useAddPerson } from "@/hooks/use-receipts";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Users, Loader2, ChevronRight, Plus, X, ArrowLeft, Pencil, Trash2 } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import type { Person } from "@shared/schema";

interface AddFromGroupDialogProps {
  receiptId: number;
  existingPeople: Person[];
  variant?: "card" | "inline";
  hasAutoGratuity?: boolean;
}

export function AddFromGroupDialog({ receiptId, existingPeople, variant = "card", hasAutoGratuity = false }: AddFromGroupDialogProps) {
  const [open, setOpen] = useState(false);
  const { data: groups, isLoading } = useFriendGroups();
  const addPerson = useAddPerson();
  const createGroup = useCreateFriendGroup();
  const addGroupMember = useAddGroupMember();
  const updateGroup = useUpdateFriendGroup();
  const deleteGroup = useDeleteFriendGroup();
  const removeGroupMember = useRemoveGroupMember();
  const { toast } = useToast();
  const [selectedMembers, setSelectedMembers] = useState<Map<string, string>>(new Map());
  const [adding, setAdding] = useState(false);

  const [creatingGroup, setCreatingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newMembers, setNewMembers] = useState<string[]>([]);
  const [memberInput, setMemberInput] = useState("");
  const [savingGroup, setSavingGroup] = useState(false);
  const memberInputRef = useRef<HTMLInputElement>(null);
  const editMemberInputRef = useRef<HTMLInputElement>(null);

  const [editingGroup, setEditingGroup] = useState<{ id: number; name: string } | null>(null);
  const [editGroupName, setEditGroupName] = useState("");
  const [editMemberInput, setEditMemberInput] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const existingNames = new Set(existingPeople.map((p) => p.name.toLowerCase()));
  const editingGroupData = editingGroup && groups ? groups.find(g => g.id === editingGroup.id) : null;

  const resetCreateForm = () => {
    setCreatingGroup(false);
    setNewGroupName("");
    setNewMembers([]);
    setMemberInput("");
  };

  const resetEditForm = () => {
    setEditingGroup(null);
    setEditGroupName("");
    setEditMemberInput("");
    setConfirmDelete(false);
  };

  const startEditing = (group: { id: number; name: string }) => {
    setEditingGroup(group);
    setEditGroupName(group.name);
    setEditMemberInput("");
    setConfirmDelete(false);
  };

  const toggleMember = (name: string, groupName: string) => {
    const next = new Map(selectedMembers);
    if (next.has(name)) {
      next.delete(name);
    } else {
      next.set(name, groupName);
    }
    setSelectedMembers(next);
  };

  const selectGroup = (memberNames: string[], groupName: string) => {
    const next = new Map(selectedMembers);
    const allSelected = memberNames.every((n) => next.has(n));
    if (allSelected) {
      memberNames.forEach((n) => next.delete(n));
    } else {
      memberNames.forEach((n) => next.set(n, groupName));
    }
    setSelectedMembers(next);
  };

  const handleAdd = async () => {
    if (selectedMembers.size === 0) return;
    setAdding(true);

    const entries = Array.from(selectedMembers.entries());
    let added = 0;
    for (const [name, groupName] of entries) {
      try {
        await new Promise<void>((resolve, reject) => {
          addPerson.mutate(
            { receiptId, name, tipPercentage: hasAutoGratuity ? 0 : 15, tipFixedAmount: 0, tipMode: "percentage", groupName, claimed: false },
            { onSuccess: () => resolve(), onError: () => reject() }
          );
        });
        added++;
      } catch {}
    }

    toast({
      title: `${added} ${added === 1 ? "person" : "people"} added`,
    });

    setSelectedMembers(new Map());
    setAdding(false);
    setOpen(false);
  };

  const handleAddMember = () => {
    const name = memberInput.trim();
    if (!name) return;
    if (newMembers.some(m => m.toLowerCase() === name.toLowerCase())) return;
    setNewMembers([...newMembers, name]);
    setMemberInput("");
    memberInputRef.current?.focus();
  };

  const handleRemoveMember = (index: number) => {
    setNewMembers(newMembers.filter((_, i) => i !== index));
  };

  const handleSaveGroup = async () => {
    const groupName = newGroupName.trim();
    if (!groupName || newMembers.length === 0) return;
    setSavingGroup(true);

    try {
      const group = await new Promise<any>((resolve, reject) => {
        createGroup.mutate(groupName, {
          onSuccess: (data) => resolve(data),
          onError: (err) => reject(err),
        });
      });

      for (const name of newMembers) {
        await new Promise<void>((resolve, reject) => {
          addGroupMember.mutate(
            { groupId: group.id, name },
            { onSuccess: () => resolve(), onError: () => reject() }
          );
        });
      }

      resetCreateForm();
    } catch {
      toast({ title: "Error", description: "Could not create group.", variant: "destructive" });
    }

    setSavingGroup(false);
  };

  const handleRenameGroup = async () => {
    if (!editingGroup || updateGroup.isPending) return;
    const trimmed = editGroupName.trim();
    if (!trimmed || trimmed === editingGroup.name) return;
    await new Promise<void>((resolve) => {
      updateGroup.mutate(
        { id: editingGroup.id, name: trimmed },
        { onSuccess: () => { setEditingGroup({ ...editingGroup, name: trimmed }); resolve(); }, onError: () => resolve() }
      );
    });
  };

  const handleAddEditMember = async () => {
    if (!editingGroup || addGroupMember.isPending) return;
    const name = editMemberInput.trim();
    if (!name) return;
    const currentMembers = editingGroupData?.members || [];
    if (currentMembers.some(m => m.name.toLowerCase() === name.toLowerCase())) {
      toast({ title: "Already exists", description: `${name} is already in this group.` });
      return;
    }
    let success = false;
    await new Promise<void>((resolve) => {
      addGroupMember.mutate(
        { groupId: editingGroup.id, name },
        { onSuccess: () => { success = true; resolve(); }, onError: () => resolve() }
      );
    });
    if (success) setEditMemberInput("");
    editMemberInputRef.current?.focus();
  };

  const handleRemoveEditMember = async (memberId: number) => {
    if (removeGroupMember.isPending) return;
    await new Promise<void>((resolve) => {
      removeGroupMember.mutate(memberId, {
        onSuccess: () => resolve(),
        onError: () => resolve(),
      });
    });
  };

  const handleDeleteGroup = async () => {
    if (!editingGroup) return;
    const deletedMemberNames = new Set(editingGroupData?.members.map(m => m.name) || []);
    await new Promise<void>((resolve) => {
      deleteGroup.mutate(editingGroup.id, {
        onSuccess: () => {
          const next = new Map(selectedMembers);
          for (const [name] of next) {
            if (deletedMemberNames.has(name)) next.delete(name);
          }
          setSelectedMembers(next);
          resetEditForm();
          resolve();
        },
        onError: () => resolve(),
      });
    });
  };

  const currentView = editingGroup ? "editing" : creatingGroup ? "creating" : "list";

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setSelectedMembers(new Map()); resetCreateForm(); resetEditForm(); } }}>
      <DialogTrigger asChild>
        {variant === "inline" ? (
          <Button
            variant="outline"
            size="lg"
            className="w-full font-bold text-base rounded-xl py-6 flex items-center justify-between border-2"
            data-testid="button-add-from-group-inline"
          >
            <div className="flex items-center gap-3">
              <Users className="h-5 w-5 text-primary" />
              <span>Add from Friend Group</span>
            </div>
            <ChevronRight className="h-5 w-5 text-slate-400" />
          </Button>
        ) : (
          <Button
            variant="outline"
            className="w-full border-2 border-dashed border-primary/20 hover:border-primary/40 rounded-xl py-6 h-auto flex flex-col items-center gap-1 shadow-none transition-all-200"
            data-testid="button-add-from-group"
          >
            <Users className="h-6 w-6 text-primary" />
            <span className="font-semibold text-sm">Add from Group</span>
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="rounded-3xl sm:max-w-[425px] max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">
            {currentView === "creating" ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={resetCreateForm}
                  className="p-1 rounded-lg hover:bg-slate-100 transition-colors"
                  data-testid="button-back-from-create"
                >
                  <ArrowLeft className="h-5 w-5 text-slate-500" />
                </button>
                <span>Create Friend Group</span>
              </div>
            ) : currentView === "editing" ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={resetEditForm}
                  className="p-1 rounded-lg hover:bg-slate-100 transition-colors"
                  data-testid="button-back-from-edit"
                >
                  <ArrowLeft className="h-5 w-5 text-slate-500" />
                </button>
                <span>Edit Group</span>
              </div>
            ) : (
              "Add from Friend Group"
            )}
          </DialogTitle>
        </DialogHeader>

        {currentView === "editing" && !editingGroupData ? (
          <div className="py-8 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : currentView === "editing" && editingGroupData ? (
          <div className="space-y-4 py-2">
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1.5 block">Group Name</label>
              <Input
                value={editGroupName}
                onChange={(e) => setEditGroupName(e.target.value)}
                onBlur={handleRenameGroup}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleRenameGroup(); } }}
                className="rounded-xl"
                autoFocus
                data-testid="input-edit-group-name"
              />
            </div>

            <div>
              <label className="text-sm font-medium text-slate-700 mb-1.5 block">
                Members ({editingGroupData.members.length})
              </label>
              <div className="flex gap-2 mb-2">
                <Input
                  ref={editMemberInputRef}
                  placeholder="Add a member"
                  value={editMemberInput}
                  onChange={(e) => setEditMemberInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleAddEditMember(); } }}
                  className="rounded-xl flex-1"
                  data-testid="input-edit-member-name"
                />
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  onClick={handleAddEditMember}
                  disabled={!editMemberInput.trim() || addGroupMember.isPending}
                  className="rounded-xl shrink-0"
                  data-testid="button-edit-add-member"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>

              <div className="space-y-1">
                {editingGroupData.members.map((member) => (
                  <div key={member.id} className="flex items-center gap-3 py-1.5 px-2 rounded-lg bg-slate-50">
                    <Avatar className="w-6 h-6">
                      <AvatarFallback className="text-xs bg-primary/10 text-primary font-bold">
                        {member.name.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-sm font-medium text-slate-700 flex-1">{member.name}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveEditMember(member.id)}
                      disabled={removeGroupMember.isPending}
                      className="p-1 rounded-full hover:bg-slate-200 transition-colors disabled:opacity-40"
                      data-testid={`button-edit-remove-member-${member.id}`}
                    >
                      <X className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                  </div>
                ))}
                {editingGroupData.members.length === 0 && (
                  <p className="text-xs text-slate-400 text-center py-2">No members in this group</p>
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100">
              {confirmDelete ? (
                <div className="space-y-2">
                  <p className="text-sm text-red-600 font-medium">Delete "{editingGroup?.name}"?</p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      className="flex-1 rounded-xl"
                      onClick={() => setConfirmDelete(false)}
                      data-testid="button-cancel-delete-group"
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="destructive"
                      className="flex-1 rounded-xl"
                      onClick={handleDeleteGroup}
                      disabled={deleteGroup.isPending}
                      data-testid="button-confirm-delete-group"
                    >
                      <Trash2 className="h-4 w-4 mr-1" />
                      Delete
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="flex items-center gap-2 w-full text-left py-2 text-sm font-medium text-red-500 hover:text-red-600 transition-colors"
                  onClick={() => setConfirmDelete(true)}
                  data-testid="button-delete-group"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete Group</span>
                </button>
              )}
            </div>
          </div>
        ) : currentView === "creating" ? (
          <div className="space-y-4 py-2">
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1.5 block">Group Name</label>
              <Input
                placeholder="e.g. Work Friends, Family"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                className="rounded-xl"
                autoFocus
                data-testid="input-group-name"
              />
            </div>

            <div>
              <label className="text-sm font-medium text-slate-700 mb-1.5 block">Members</label>
              <div className="flex gap-2">
                <Input
                  ref={memberInputRef}
                  placeholder="Enter a name"
                  value={memberInput}
                  onChange={(e) => setMemberInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleAddMember(); } }}
                  className="rounded-xl flex-1"
                  data-testid="input-member-name"
                />
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  onClick={handleAddMember}
                  disabled={!memberInput.trim()}
                  className="rounded-xl shrink-0"
                  data-testid="button-add-member"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {newMembers.length > 0 && (
              <div className="space-y-1">
                {newMembers.map((name, idx) => (
                  <div key={idx} className="flex items-center gap-3 py-1.5 px-2 rounded-lg bg-slate-50">
                    <Avatar className="w-6 h-6">
                      <AvatarFallback className="text-xs bg-primary/10 text-primary font-bold">
                        {name.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-sm font-medium text-slate-700 flex-1">{name}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(idx)}
                      className="p-1 rounded-full hover:bg-slate-200 transition-colors"
                      data-testid={`button-remove-member-${idx}`}
                    >
                      <X className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <Button
              className="w-full rounded-xl py-5 text-base font-semibold"
              onClick={handleSaveGroup}
              disabled={savingGroup || !newGroupName.trim() || newMembers.length === 0}
              data-testid="button-save-group"
            >
              {savingGroup ? <Loader2 className="animate-spin mr-2 h-4 w-4" /> : null}
              {savingGroup ? "Creating..." : `Create Group (${newMembers.length} ${newMembers.length === 1 ? "member" : "members"})`}
            </Button>
          </div>
        ) : (
          <>
            {isLoading && (
              <div className="py-8 flex justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
              </div>
            )}

            {!isLoading && (!groups || groups.length === 0) && (
              <div className="py-8 text-center space-y-3">
                <Users className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-slate-500 text-sm">No friend groups yet.</p>
                <Button
                  variant="outline"
                  className="rounded-xl font-semibold"
                  onClick={() => setCreatingGroup(true)}
                  data-testid="button-create-first-group"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Create a Group
                </Button>
              </div>
            )}

            {groups && groups.length > 0 && (
              <div className="space-y-4 py-2">
                {groups.map((group) => (
                  <div key={group.id} className="space-y-2" data-testid={`group-select-${group.id}`}>
                    <div className="flex items-center gap-2 w-full">
                      <button
                        type="button"
                        className="flex items-center gap-2 flex-1 text-left"
                        onClick={() => selectGroup(group.members.map((m) => m.name), group.name)}
                        data-testid={`button-select-all-group-${group.id}`}
                      >
                        <Users className="w-4 h-4 text-primary" />
                        <span className="text-sm font-bold text-slate-700">{group.name}</span>
                        <span className="text-xs text-slate-400">({group.members.length})</span>
                      </button>
                      <button
                        type="button"
                        className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
                        onClick={() => startEditing(group)}
                        data-testid={`button-edit-group-${group.id}`}
                      >
                        <Pencil className="h-3.5 w-3.5 text-gray-500 active:text-gray-600" />
                      </button>
                    </div>
                    <div className="space-y-1 ml-6">
                      {group.members.map((member) => {
                        const alreadyAdded = existingNames.has(member.name.toLowerCase());
                        return (
                          <label
                            key={member.id}
                            className={`flex items-center gap-3 py-1.5 px-2 rounded-lg cursor-pointer hover:bg-slate-50 transition-colors ${alreadyAdded ? "opacity-50" : ""}`}
                            data-testid={`checkbox-member-${member.id}`}
                          >
                            <Checkbox
                              checked={selectedMembers.has(member.name) || alreadyAdded}
                              disabled={alreadyAdded}
                              onCheckedChange={() => !alreadyAdded && toggleMember(member.name, group.name)}
                            />
                            <Avatar className="w-6 h-6">
                              <AvatarFallback className="text-xs bg-primary/10 text-primary font-bold">
                                {member.name.charAt(0).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <span className="text-sm font-medium text-slate-700">
                              {member.name}
                              {alreadyAdded && <span className="text-xs text-slate-400 ml-1">(already added)</span>}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  className="flex items-center gap-2 w-full text-left py-2 text-sm font-medium text-primary hover:text-primary/80 transition-colors"
                  onClick={() => setCreatingGroup(true)}
                  data-testid="button-create-new-group"
                >
                  <Plus className="w-4 h-4" />
                  <span>New Group</span>
                </button>
              </div>
            )}

            {groups && groups.length > 0 && (
              <DialogFooter>
                <Button
                  className="w-full rounded-xl py-5 text-lg font-semibold"
                  onClick={handleAdd}
                  disabled={adding || selectedMembers.size === 0}
                  data-testid="button-confirm-add-from-group"
                >
                  {adding ? (
                    <Loader2 className="animate-spin mr-2" />
                  ) : null}
                  {selectedMembers.size > 0
                    ? `Add ${selectedMembers.size} ${selectedMembers.size === 1 ? "Person" : "People"}`
                    : "Select People to Add"}
                </Button>
              </DialogFooter>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
