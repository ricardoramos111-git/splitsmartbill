import { useState } from "react";
import { useLocation } from "wouter";
import { useCreateReceipt, useAddPerson } from "@/hooks/use-receipts";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Plus } from "lucide-react";
import { markReceiptAsOwned, markMyPerson } from "@/lib/host-utils";
import { celebrateSuccess } from "@/lib/celebrate";

export function CreateReceiptDialog() {
  const [open, setOpen] = useState(false);
  const [, setLocation] = useLocation();
  const createReceipt = useCreateReceipt();
  const addPerson = useAddPerson();

  const [title, setTitle] = useState("");
  const [hostName, setHostName] = useState("");
  const [tax, setTax] = useState("");
  const [serviceFee, setServiceFee] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const taxCents = Math.round(parseFloat(tax || "0") * 100);
    const feeCents = Math.round(parseFloat(serviceFee || "0") * 100);

    createReceipt.mutate(
      {
        title: title || "New Receipt",
        tax: taxCents,
        serviceFee: feeCents,
      },
      {
        onSuccess: (data: any) => {
          markReceiptAsOwned(data.id, data.hostToken);
          const name = hostName.trim() || "Host";
          addPerson.mutate(
            { receiptId: data.id, name, tipPercentage: 15, tipFixedAmount: 0, tipMode: "percentage", paidStatus: true, claimed: true },
            {
              onSuccess: (personData: any) => {
                markMyPerson(data.id, personData.id);
                celebrateSuccess();
                setOpen(false);
                setLocation(`/receipt/${data.id}/guests`);
                setTitle("");
                setHostName("");
                setTax("");
                setServiceFee("");
              },
              onError: () => {
                setOpen(false);
                setLocation(`/receipt/${data.id}/guests`);
              },
            }
          );
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="lg" className="w-full font-bold text-lg" data-testid="button-enter-manually">
          <Plus className="mr-2 h-5 w-5" />
          Enter Manually
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px] rounded-3xl">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold font-display">New Receipt</DialogTitle>
          <DialogDescription>
            Enter the receipt details. You can add items and people next.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-6 py-4">
          <div className="grid gap-2">
            <Label htmlFor="host-name" className="text-base font-medium">Your Name</Label>
            <Input
              id="host-name"
              placeholder="e.g. Alex"
              className="text-lg py-6 rounded-xl"
              value={hostName}
              onChange={(e) => setHostName(e.target.value)}
              required
              data-testid="input-host-name"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="title" className="text-base font-medium">Where did you eat?</Label>
            <Input
              id="title"
              placeholder="e.g. Sushi Palace"
              className="text-lg py-6 rounded-xl"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              data-testid="input-receipt-title"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="tax" className="text-base font-medium">Tax ($)</Label>
              <Input
                id="tax"
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                className="text-lg py-6 rounded-xl"
                value={tax}
                onChange={(e) => setTax(e.target.value)}
                data-testid="input-receipt-tax"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="fee" className="text-base font-medium">Service Fee ($)</Label>
              <Input
                id="fee"
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                className="text-lg py-6 rounded-xl"
                value={serviceFee}
                onChange={(e) => setServiceFee(e.target.value)}
                data-testid="input-receipt-fee"
              />
            </div>
          </div>
          <DialogFooter>
            <Button 
              type="submit" 
              className="w-full rounded-xl py-6 text-lg font-semibold"
              disabled={createReceipt.isPending || addPerson.isPending || !hostName.trim()}
              data-testid="button-create-receipt"
            >
              {(createReceipt.isPending || addPerson.isPending) ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating...
                </>
              ) : (
                "Create Receipt"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
