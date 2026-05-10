import { useState } from "react";
import { useRoute, useLocation } from "wouter";
import { useReceipt, useAddPerson } from "@/hooks/use-receipts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Loader2, Users, Home, UserCheck, UserPlus } from "lucide-react";
import { markGuestPerson, getHostPerson } from "@/lib/host-utils";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

export default function JoinReceiptPage() {
  const [, params] = useRoute("/receipt/:id/join");
  const [, setLocation] = useLocation();
  const id = parseInt(params?.id || "0");
  const { data: receipt, isLoading, error } = useReceipt(id);
  const addPerson = useAddPerson();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [claimingId, setClaimingId] = useState<number | null>(null);
  const [showAddNew, setShowAddNew] = useState(false);

  const rawTab = new URLSearchParams(window.location.search).get("tab");
  const tabParam = rawTab && ["items", "people", "summary"].includes(rawTab) ? rawTab : null;
  const baseReceiptUrl = tabParam ? `/receipt/${id}?tab=${tabParam}` : `/receipt/${id}`;
  const smartReceiptUrl = `/receipt/${id}?tab=smart`;

  const allPeople = receipt?.people || [];
  const hostPerson = receipt ? getHostPerson(receipt) : null;
  const hostPersonId = hostPerson?.id ?? null;
  const guestPeople = allPeople.filter((p: any) => p.id !== hostPersonId);
  const unclaimedPeople = guestPeople.filter((p: any) => !p.claimed);
  const hasClaimableNames = guestPeople.length > 0;

  const existingNames = allPeople.map((p: any) => p.name.toLowerCase().trim());
  const isDuplicate = name.trim() !== "" && existingNames.includes(name.toLowerCase().trim());

  const handleClaim = async (personId: number) => {
    setClaimingId(personId);
    try {
      await apiRequest("POST", `/api/people/${personId}/claim`);
      markGuestPerson(id, personId);
      setLocation(smartReceiptUrl);
    } catch (err: any) {
      const msg = err?.message || "";
      if (msg.includes("already been claimed")) {
        markGuestPerson(id, personId);
        setLocation(smartReceiptUrl);
      } else {
        toast({ title: "Error", description: "Something went wrong. Please try again.", variant: "destructive" });
        setClaimingId(null);
      }
    }
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || isDuplicate) return;
    addPerson.mutate(
      {
        receiptId: id,
        name: name.trim(),
        tipPercentage: (receipt?.autoGratuity || 0) > 0 ? 0 : 15,
        tipFixedAmount: 0,
        tipMode: "percentage",
        claimed: true,
      },
      {
        onSuccess: (data) => {
          markGuestPerson(id, data.id);
          setLocation(smartReceiptUrl);
        },
      }
    );
  };

  const handleViewOnly = () => {
    sessionStorage.setItem(`viewOnly-${id}`, "true");
    setLocation(baseReceiptUrl);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="w-full max-w-sm space-y-4">
          <Skeleton className="h-10 w-48 mx-auto rounded-xl bg-slate-200" />
          <Skeleton className="h-48 w-full rounded-3xl bg-slate-200" />
        </div>
      </div>
    );
  }

  if (error || !receipt) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center space-y-4">
          <p className="text-slate-500 text-lg">Receipt not found</p>
          <Button
            variant="outline"
            onClick={() => setLocation("/")}
            className="rounded-xl"
          >
            Go Home
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="px-4 pt-6 pb-2">
        <button
          onClick={() => setLocation("/")}
          className="flex items-center gap-1 px-3 py-2 rounded-full bg-primary/10 hover:bg-primary/20 transition-colors"
          data-testid="button-home-join"
        >
          <Home className="w-5 h-5 text-primary" />
          <span className="text-sm font-semibold text-primary">Home</span>
        </button>
      </header>

      <div className="flex-1 flex flex-col items-center justify-center px-6 pb-12">
        <div className="w-full max-w-sm space-y-6">
          <div className="text-center space-y-3">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto">
              <Users className="w-8 h-8 text-primary" />
            </div>
            <h1 className="text-2xl font-extrabold font-display text-slate-900" data-testid="text-join-title">
              Join the Bill
            </h1>
            <p className="text-slate-500" data-testid="text-join-receipt-name">
              You've been invited to split <span className="font-semibold text-slate-700">"{receipt.title}"</span>
            </p>
          </div>

          {hasClaimableNames && (
            <div className="space-y-3">
              <p className="text-sm font-medium text-slate-600 text-center">
                Tap your name to join
              </p>
              <div className="space-y-2">
                {guestPeople.map((person: any) => {
                  const initials = person.name.charAt(0).toUpperCase();
                  const isClaiming = claimingId === person.id;
                  return (
                    <button
                      key={person.id}
                      onClick={() => handleClaim(person.id)}
                      disabled={claimingId !== null}
                      className={cn(
                        "w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl border-2 transition-all text-left",
                        isClaiming
                          ? "bg-primary/5 border-primary shadow-sm"
                          : "bg-white border-slate-200 hover:border-primary/40 hover:shadow-md active:scale-[0.98]",
                        claimingId !== null && !isClaiming && "opacity-50"
                      )}
                      data-testid={`button-claim-${person.id}`}
                    >
                      <div className="w-10 h-10 rounded-full bg-primary/10 border-2 border-primary/20 flex items-center justify-center text-sm font-bold text-primary shrink-0">
                        {initials}
                      </div>
                      <span className="text-[15px] font-semibold text-slate-800 flex-1">
                        {person.name}
                      </span>
                      {isClaiming ? (
                        <Loader2 className="w-5 h-5 text-primary animate-spin shrink-0" />
                      ) : (
                        <UserCheck className="w-5 h-5 text-primary/40 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {hasClaimableNames && !showAddNew && (
            <button
              onClick={() => setShowAddNew(true)}
              className="w-full flex items-center justify-center gap-2 py-3 text-sm text-slate-400 hover:text-slate-600 transition-colors"
              data-testid="button-show-add-new"
            >
              <UserPlus className="w-4 h-4" />
              I'm not on the list
            </button>
          )}

          {(showAddNew || !hasClaimableNames) && (
            <form onSubmit={handleJoin} className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="join-name" className="text-sm font-medium text-slate-700">
                  {hasClaimableNames ? "Add yourself" : "What's your name?"}
                </label>
                <Input
                  id="join-name"
                  placeholder="Enter your name"
                  className="rounded-xl text-lg py-6 text-center"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  autoFocus
                  data-testid="input-join-name"
                />
                {isDuplicate && (
                  <p className="text-sm text-red-500" data-testid="text-duplicate-join-name-error">
                    "{name.trim()}" is already on this receipt. Look for your name above to claim it.
                  </p>
                )}
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full bg-primary text-primary-foreground font-bold text-lg rounded-xl py-6 shadow-md hover:shadow-lg"
                disabled={addPerson.isPending || !name.trim() || isDuplicate}
                data-testid="button-join-submit"
              >
                {addPerson.isPending ? (
                  <Loader2 className="animate-spin mr-2" />
                ) : null}
                Join & View Bill
              </Button>
            </form>
          )}

          <button
            onClick={handleViewOnly}
            className="w-full text-center text-sm text-slate-400 hover:text-slate-600 transition-colors py-2"
            data-testid="button-join-skip"
          >
            Just view the bill without joining
          </button>
        </div>
      </div>
    </div>
  );
}
