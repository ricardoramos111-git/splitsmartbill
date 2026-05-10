import { useState } from "react";
import { Link } from "wouter";
import {
  useFriendGroups,
  useCreateFriendGroup,
  useDeleteFriendGroup,
  useAddGroupMember,
  useRemoveGroupMember,
  useUpdateFriendGroup,
} from "@/hooks/use-friend-groups";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Home,
  Users,
  Plus,
  Trash2,
  UserPlus,
  X,
  Pencil,
  Check,
  Loader2,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import type { FriendGroupWithMembers } from "@shared/schema";

function GroupCard({ group }: { group: FriendGroupWithMembers }) {
  const [showAddMember, setShowAddMember] = useState(false);
  const [memberName, setMemberName] = useState("");
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(group.name);
  const deleteGroup = useDeleteFriendGroup();
  const addMember = useAddGroupMember();
  const removeMember = useRemoveGroupMember();
  const updateGroup = useUpdateFriendGroup();

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberName.trim()) return;
    addMember.mutate(
      { groupId: group.id, name: memberName.trim() },
      { onSuccess: () => setMemberName("") }
    );
  };

  const handleSaveName = () => {
    if (editName.trim() && editName.trim() !== group.name) {
      updateGroup.mutate({ id: group.id, name: editName.trim() });
    }
    setEditing(false);
  };

  return (
    <Card className="overflow-hidden rounded-3xl border shadow-sm" data-testid={`group-card-${group.id}`}>
      <div className="p-4">
        <div className="flex items-center justify-between mb-3">
          {editing ? (
            <div className="flex items-center gap-2 flex-1 mr-2">
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="text-lg font-bold h-8 rounded-lg"
                onKeyDown={(e) => e.key === "Enter" && handleSaveName()}
                data-testid={`input-edit-group-name-${group.id}`}
              />
              <button onClick={handleSaveName} className="text-primary hover:text-primary/80">
                <Check className="w-5 h-5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              <h3 className="text-lg font-bold text-slate-900" data-testid={`text-group-name-${group.id}`}>
                {group.name}
              </h3>
              <button
                onClick={() => { setEditing(true); setEditName(group.name); }}
                className="text-slate-400 hover:text-slate-600 p-1"
                data-testid={`button-edit-group-${group.id}`}
              >
                <Pencil className="w-3.5 h-3.5 text-gray-500 active:text-gray-600" />
              </button>
            </div>
          )}
          <button
            onClick={() => {
              if (confirm(`Delete "${group.name}" group?`)) {
                deleteGroup.mutate(group.id);
              }
            }}
            className="text-slate-400 hover:text-red-500 transition-colors p-1"
            data-testid={`button-delete-group-${group.id}`}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-2 mb-3">
          <AnimatePresence>
            {group.members.map((member) => (
              <motion.div
                key={member.id}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                className="flex items-center gap-1.5 bg-slate-100 rounded-full pl-1 pr-2 py-1"
                data-testid={`member-chip-${member.id}`}
              >
                <Avatar className="w-6 h-6">
                  <AvatarFallback className="text-xs bg-primary/10 text-primary font-bold">
                    {member.name.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="text-sm font-medium text-slate-700">{member.name}</span>
                <button
                  onClick={() => removeMember.mutate(member.id)}
                  className="text-slate-400 hover:text-red-500 transition-colors ml-0.5"
                  data-testid={`button-remove-member-${member.id}`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
          {group.members.length === 0 && (
            <p className="text-sm text-slate-400 italic">No members yet</p>
          )}
        </div>

        {showAddMember ? (
          <form onSubmit={handleAddMember} className="flex gap-2">
            <Input
              placeholder="Friend's name"
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              className="flex-1 rounded-lg text-sm"
              data-testid={`input-add-member-${group.id}`}
            />
            <Button
              type="submit"
              size="sm"
              className="rounded-lg"
              disabled={addMember.isPending || !memberName.trim()}
              data-testid={`button-submit-member-${group.id}`}
            >
              {addMember.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Add"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => { setShowAddMember(false); setMemberName(""); }}
            >
              <X className="w-4 h-4" />
            </Button>
          </form>
        ) : (
          <Button
            variant="outline"
            size="sm"
            className="w-full rounded-lg border-dashed"
            onClick={() => setShowAddMember(true)}
            data-testid={`button-add-member-${group.id}`}
          >
            <UserPlus className="w-4 h-4 mr-2" />
            Add Friend
          </Button>
        )}
      </div>
    </Card>
  );
}

export default function FriendGroupsPage() {
  const { data: groups, isLoading } = useFriendGroups();
  const createGroup = useCreateFriendGroup();
  const [showCreate, setShowCreate] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    createGroup.mutate(newGroupName.trim(), {
      onSuccess: () => {
        setNewGroupName("");
        setShowCreate(false);
      },
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 p-4 max-w-lg mx-auto space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full rounded-3xl" />
        <Skeleton className="h-40 w-full rounded-3xl" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      <div className="bg-white border-b shadow-sm">
        <div className="max-w-lg mx-auto px-4 py-4">
          <div className="flex items-center gap-3">
            <Link href="/">
              <button className="flex items-center gap-1 px-3 py-2 rounded-full bg-primary/10 hover:bg-primary/20 transition-colors" data-testid="button-back-groups">
                <Home className="w-5 h-5 text-primary" />
                <span className="text-sm font-semibold text-primary">Home</span>
              </button>
            </Link>
            <div>
              <h1 className="text-xl font-extrabold font-display text-slate-900" data-testid="text-groups-title">
                Friend Groups
              </h1>
              <p className="text-sm text-slate-500 mt-0.5">Save groups to quickly add friends to receipts</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 pt-6 space-y-4">
        {groups && groups.length > 0 && (
          <Button
            className="w-full rounded-xl py-5 text-base font-semibold"
            onClick={() => setShowCreate(true)}
            data-testid="button-create-group"
          >
            <Plus className="w-5 h-5 mr-2" />
            New Group
          </Button>
        )}

        {groups && groups.length === 0 && (
          <div className="text-center py-16">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <Users className="w-8 h-8 text-primary" />
            </div>
            <h2 className="text-lg font-bold text-slate-700 mb-2">No groups yet</h2>
            <p className="text-slate-500 text-sm mb-6">
              Create a group to quickly add your regular crew to any receipt.
            </p>
            <Button
              className="rounded-xl"
              onClick={() => setShowCreate(true)}
              data-testid="button-create-group-empty"
            >
              <Plus className="w-4 h-4 mr-2" />
              Create Your First Group
            </Button>
          </div>
        )}

        <AnimatePresence>
          {groups?.map((group) => (
            <motion.div
              key={group.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <GroupCard group={group} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="rounded-3xl sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">Create Friend Group</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="grid gap-4 py-2">
            <Input
              placeholder="e.g. College Friends, Work Lunch Crew"
              className="rounded-xl text-lg py-5"
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              required
              data-testid="input-new-group-name"
            />
            <DialogFooter>
              <Button
                type="submit"
                className="w-full rounded-xl py-5 text-lg font-semibold"
                disabled={createGroup.isPending || !newGroupName.trim()}
                data-testid="button-submit-group"
              >
                {createGroup.isPending ? <Loader2 className="animate-spin" /> : "Create Group"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
