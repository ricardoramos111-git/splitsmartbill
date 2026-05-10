import { useState } from "react";
import { useAddItem } from "@/hooks/use-receipts";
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
import { Loader2, PlusCircle } from "lucide-react";

interface AddItemDialogProps {
  receiptId: number;
}

export function AddItemDialog({ receiptId }: AddItemDialogProps) {
  const [open, setOpen] = useState(false);
  const addItem = useAddItem();
  
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const priceCents = Math.round(parseFloat(price || "0") * 100);

    addItem.mutate(
      {
        receiptId,
        name,
        price: priceCents,
      },
      {
        onSuccess: () => {
          setOpen(false);
          setName("");
          setPrice("");
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button className="w-full bg-transparent border-none text-[var(--green-primary)] font-medium text-[14px] py-2 text-center cursor-pointer hover:opacity-70 transition-opacity active:opacity-50" data-testid="button-add-item">
          + Add Item
        </button>
      </DialogTrigger>
      <DialogContent className="rounded-3xl sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Add Item</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-6 py-4">
          <div className="grid gap-2">
            <Label htmlFor="name">Item Name</Label>
            <Input
              id="name"
              placeholder="e.g. Spicy Tuna Roll"
              className="rounded-xl"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              data-testid="input-item-name"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="price">Price ($)</Label>
            <Input
              id="price"
              type="text"
              inputMode="decimal"
              placeholder="0.00"
              className="rounded-xl text-lg"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              required
              data-testid="input-item-price"
            />
          </div>
          <DialogFooter>
            <Button type="submit" className="w-full rounded-xl" disabled={addItem.isPending} data-testid="button-submit-item">
              {addItem.isPending ? <Loader2 className="animate-spin" /> : "Add Item"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
