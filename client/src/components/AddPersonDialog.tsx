import { useState } from "react";
import { useAddPerson } from "@/hooks/use-receipts";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, UserPlus, ChevronRight } from "lucide-react";

interface AddPersonDialogProps {
  receiptId: number;
  existingNames?: string[];
  variant?: "card" | "inline";
  hasAutoGratuity?: boolean;
}

export function AddPersonDialog({ receiptId, existingNames = [], variant = "card", hasAutoGratuity = false }: AddPersonDialogProps) {
  const [open, setOpen] = useState(false);
  const addPerson = useAddPerson();
  const [name, setName] = useState("");

  const isDuplicate = existingNames.some(
    (n) => n.toLowerCase().trim() === name.toLowerCase().trim()
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isDuplicate) return;
    addPerson.mutate(
      {
        receiptId,
        name,
        tipPercentage: hasAutoGratuity ? 0 : 15,
        tipFixedAmount: 0,
        tipMode: "percentage",
        claimed: false,
      },
      {
        onSuccess: () => {
          setOpen(false);
          setName("");
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {variant === "inline" ? (
          <Button
            variant="outline"
            size="lg"
            className="w-full font-bold text-base rounded-xl py-6 flex items-center justify-between border-2"
            data-testid="button-add-guest-manually"
          >
            <div className="flex items-center gap-3">
              <UserPlus className="h-5 w-5 text-slate-500" />
              <span>Add Guest Manually</span>
            </div>
            <ChevronRight className="h-5 w-5 text-slate-400" />
          </Button>
        ) : (
          <Button className="w-full bg-secondary text-secondary-foreground hover:bg-secondary/80 border-2 border-dashed border-primary/20 hover:border-primary/40 rounded-xl py-6 h-auto flex flex-col items-center gap-1 shadow-none transition-all-200" data-testid="button-add-person">
            <UserPlus className="h-6 w-6 text-primary" />
            <span className="font-semibold">Add Person</span>
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="rounded-3xl sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Add Person</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-6 py-4">
          <div className="grid gap-2">
            <Label htmlFor="person-name">Name</Label>
            <Input
              id="person-name"
              placeholder="e.g. Sarah"
              className="rounded-xl text-lg py-6"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              data-testid="input-person-name"
            />
            {isDuplicate && name.trim() && (
              <p className="text-sm text-red-500" data-testid="text-duplicate-name-error">
                "{name.trim()}" is already added.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button type="submit" className="w-full rounded-xl py-6 text-lg font-semibold" disabled={addPerson.isPending || isDuplicate || !name.trim()} data-testid="button-submit-person">
              {addPerson.isPending ? <Loader2 className="animate-spin" /> : "Add Person"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
