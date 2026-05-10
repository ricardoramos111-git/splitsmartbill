import { useState, useEffect } from "react";
import { CreateReceiptDialog } from "@/components/CreateReceiptDialog";
import { ScanReceiptDialog } from "@/components/ScanReceiptDialog";
import { Receipt, History, Users, ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function HomePage() {
  const [lastReceiptId, setLastReceiptId] = useState<string | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem("splitsmart_last_receipt");
    if (saved) setLastReceiptId(saved);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-8 text-center">
        
        <div className="space-y-4">
          <div className="mx-auto w-24 h-24 bg-gradient-to-tr from-primary to-primary/60 rounded-3xl shadow-xl shadow-primary/20 flex items-center justify-center">
            <Receipt className="w-10 h-10 text-primary-foreground" />
          </div>
          <h1 className="text-4xl font-extrabold font-display tracking-tight text-slate-900">
            Split<span className="text-primary">Smart</span>
          </h1>
          <p className="text-slate-500 text-lg max-w-[280px] mx-auto leading-relaxed">
            The easiest way to split restaurant bills with friends. No math required.
          </p>
        </div>

        {lastReceiptId && (
          <Link href={`/receipt/${lastReceiptId}`}>
            <Button
              variant="outline"
              size="lg"
              className="w-full border-primary/30 bg-primary/5 hover:bg-primary/10 text-primary font-semibold"
              data-testid="button-continue-receipt"
            >
              Continue Last Receipt
              <ArrowRight className="ml-2 w-4 h-4" />
            </Button>
          </Link>
        )}

        <div className="pt-8 space-y-3">
          <ScanReceiptDialog />
          <CreateReceiptDialog />

          <div className="flex items-center justify-center gap-6 mt-4">
            <Link href="/history">
              <button className="flex items-center gap-2 py-3 text-sm font-semibold text-slate-500 hover:text-primary transition-colors" data-testid="button-view-history">
                <History className="w-4 h-4" />
                History
              </button>
            </Link>
            <div className="w-px h-4 bg-slate-300" />
            <Link href="/groups">
              <button className="flex items-center gap-2 py-3 text-sm font-semibold text-slate-500 hover:text-primary transition-colors" data-testid="button-friend-groups">
                <Users className="w-4 h-4" />
                Friend Groups
              </button>
            </Link>
          </div>
          
          <p className="text-sm text-slate-400">
            You can edit everything later.
          </p>
        </div>

        <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-slate-100 to-transparent pointer-events-none -z-10" />
      </div>
    </div>
  );
}
