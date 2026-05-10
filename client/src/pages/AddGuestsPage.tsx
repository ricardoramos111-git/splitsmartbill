import { useState } from "react";
import { useRoute, useLocation } from "wouter";
import { useReceipt } from "@/hooks/use-receipts";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AddPersonDialog } from "@/components/AddPersonDialog";
import { AddFromGroupDialog } from "@/components/AddFromGroupDialog";
import { Home, MessageSquare, QrCode, UserPlus, ChevronRight, ArrowLeft } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export default function AddGuestsPage() {
  const [, params] = useRoute("/receipt/:id/guests");
  const [, setLocation] = useLocation();
  const id = parseInt(params?.id || "0");
  const { data: receipt, isLoading } = useReceipt(id);
  const [showQR, setShowQR] = useState(false);

  const receiptUrl = `${window.location.origin}/receipt/${id}/join`;

  const handleInviteSMS = () => {
    const message = `Join me to split the bill! Open this link: ${receiptUrl}`;
    window.open(`sms:?body=${encodeURIComponent(message)}`, "_self");
  };

  const handleContinue = () => {
    setLocation(`/receipt/${id}`);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 p-4 space-y-4">
        <Skeleton className="h-16 w-full rounded-xl bg-slate-200" />
        <Skeleton className="h-64 w-full rounded-3xl bg-slate-200" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="px-4 pt-3 pb-1">
        <button
          onClick={() => setLocation("/")}
          className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-primary/10 hover:bg-primary/20 transition-colors"
          data-testid="button-home"
        >
          <Home className="w-4 h-4 text-primary" />
          <span className="text-sm font-semibold text-primary">Home</span>
        </button>
      </header>

      <div className="flex-1 flex flex-col px-6 pt-1 pb-6 max-w-md mx-auto w-full">
        <h1 className="text-xl font-extrabold font-display text-slate-900 text-center mb-3" data-testid="text-add-guests-title">
          Add Guests
        </h1>

        <div className="border-t border-slate-200 mb-3" />

        <div className="space-y-2 flex-1">
          <Button
            variant="outline"
            size="lg"
            className="w-full font-bold text-base rounded-xl py-4 flex items-center gap-3 justify-center border-2"
            onClick={handleInviteSMS}
            data-testid="button-invite-sms"
          >
            <MessageSquare className="h-5 w-5" />
            Invite via SMS
          </Button>

          <Button
            variant="outline"
            size="lg"
            className="w-full font-bold text-base rounded-xl py-4 flex items-center gap-3 justify-center border-2"
            onClick={() => setShowQR(true)}
            data-testid="button-show-qr"
          >
            <QrCode className="h-5 w-5" />
            Show QR Code
          </Button>

          <div className="flex items-center gap-4 py-1">
            <div className="flex-1 border-t border-slate-200" />
            <span className="text-sm font-medium text-slate-400">Or</span>
            <div className="flex-1 border-t border-slate-200" />
          </div>

          <AddPersonDialog receiptId={id} variant="inline" existingNames={receipt?.people?.map((p: any) => p.name) || []} />
          <AddFromGroupDialog receiptId={id} existingPeople={receipt?.people || []} variant="inline" />
        </div>

        <div className="mt-auto pt-3 space-y-2">
          <p className="text-xs text-slate-400 text-center">
            Guests don't need to download the app.
          </p>

          <Button
            size="lg"
            className="w-full bg-primary text-primary-foreground font-bold text-lg rounded-xl py-4 shadow-md hover:shadow-lg"
            onClick={handleContinue}
            data-testid="button-continue"
          >
            Continue
          </Button>
        </div>
      </div>

      <Dialog open={showQR} onOpenChange={setShowQR}>
        <DialogContent className="sm:max-w-[350px] rounded-3xl">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-center">Scan to Join</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center gap-4 py-4">
            <div className="bg-white p-4 rounded-3xl shadow-inner border">
              <QRCodeSVG
                value={receiptUrl}
                size={200}
                level="H"
                data-testid="qr-code"
              />
            </div>
            <p className="text-sm text-muted-foreground text-center max-w-[250px]">
              Have your friends scan this code to view and join the bill split.
            </p>
            {receipt && (
              <p className="text-xs text-slate-400 font-medium">{receipt.title}</p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
