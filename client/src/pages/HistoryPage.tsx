import { useState, useRef, useCallback } from "react";
import { useAllReceipts, useUpdatePerson, useDeleteReceipt, useDeleteAllReceipts } from "@/hooks/use-receipts";
import { Link } from "wouter";
import { Home, Receipt, CheckCircle2, Circle, Users, Calendar, ChevronRight, Trash2, CheckSquare, Square, Crown, MapPin } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Person, Item, ItemAssignment } from "@shared/schema";
import { isReceiptOwner, getHostPerson } from "@/lib/host-utils";

function calculatePersonTotal(person: Person, items: Item[], assignments: ItemAssignment[], tax: number, serviceFee: number) {
  let subtotal = 0;
  items.forEach((item) => {
    const itemAssigns = assignments.filter((a) => a.itemId === item.id);
    if (itemAssigns.find((a) => a.personId === person.id)) {
      subtotal += item.price / itemAssigns.length;
    }
  });

  const allAssignedItemsSum = items.reduce((sum, item) => {
    const isAssigned = assignments.some((a) => a.itemId === item.id);
    return isAssigned ? sum + item.price : sum;
  }, 0);

  const ratio = allAssignedItemsSum > 0 ? subtotal / allAssignedItemsSum : 0;
  const taxShare = tax * ratio;
  const feeShare = serviceFee * ratio;
  const tipAmount = person.tipMode === "fixed"
    ? person.tipFixedAmount
    : subtotal * (person.tipPercentage / 100);
  const total = subtotal + taxShare + feeShare + tipAmount;

  return { subtotal, taxShare, feeShare, tipAmount, total };
}

function SwipeableCard({ children, onDelete, receiptId }: { children: React.ReactNode; onDelete: () => void; receiptId: number }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const startXRef = useRef(0);
  const currentXRef = useRef(0);
  const swipingRef = useRef(false);
  const openRef = useRef(false);
  const DELETE_THRESHOLD = 80;

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    startXRef.current = e.touches[0].clientX;
    swipingRef.current = true;
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!swipingRef.current || !containerRef.current) return;
    const diff = startXRef.current - e.touches[0].clientX;
    const offset = openRef.current ? diff + DELETE_THRESHOLD : diff;
    currentXRef.current = Math.max(0, Math.min(offset, DELETE_THRESHOLD));
    containerRef.current.style.transform = `translateX(-${currentXRef.current}px)`;
    containerRef.current.style.transition = 'none';
  }, []);

  const handleTouchEnd = useCallback(() => {
    if (!swipingRef.current || !containerRef.current) return;
    swipingRef.current = false;
    containerRef.current.style.transition = 'transform 0.3s ease';
    if (currentXRef.current > DELETE_THRESHOLD / 2) {
      containerRef.current.style.transform = `translateX(-${DELETE_THRESHOLD}px)`;
      openRef.current = true;
    } else {
      containerRef.current.style.transform = 'translateX(0)';
      openRef.current = false;
    }
  }, []);

  const resetSwipe = useCallback(() => {
    if (containerRef.current) {
      containerRef.current.style.transition = 'transform 0.3s ease';
      containerRef.current.style.transform = 'translateX(0)';
      openRef.current = false;
    }
  }, []);

  return (
    <div className="relative overflow-hidden rounded-3xl" data-testid={`swipeable-card-${receiptId}`}>
      <button
        className="absolute right-0 top-0 bottom-0 w-20 bg-red-500 flex items-center justify-center z-0"
        onClick={() => {
          if (confirm("Delete this receipt? This cannot be undone.")) {
            resetSwipe();
            onDelete();
          }
        }}
        data-testid={`button-swipe-delete-${receiptId}`}
      >
        <Trash2 className="w-5 h-5 text-white" />
      </button>
      <div
        ref={containerRef}
        className="relative z-10"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{ willChange: 'transform' }}
      >
        {children}
      </div>
    </div>
  );
}

export default function HistoryPage() {
  const { data: receipts, isLoading, isFetching, isPlaceholderData } = useAllReceipts();
  const updatePerson = useUpdatePerson();
  const deleteReceipt = useDeleteReceipt();
  const deleteAllReceipts = useDeleteAllReceipts();
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [locationSheetTitle, setLocationSheetTitle] = useState<string | null>(null);

  const togglePaid = (personId: number, receiptId: number, currentStatus: boolean) => {
    updatePerson.mutate({ id: personId, receiptId, paidStatus: !currentStatus });
  };

  const allIds = receipts ? receipts.map((r: any) => r.id) as number[] : [];

  const toggleSelect = (id: number) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    setSelectedIds(new Set(allIds));
    alert(`All ${allIds.length} receipts selected. Pressing Delete will remove all of them permanently.`);
  };
  const deselectAll = () => setSelectedIds(new Set());

  const handleDeleteSelected = () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    if (confirm(`Delete ${ids.length} receipt${ids.length > 1 ? "s" : ""}? This cannot be undone.`)) {
      deleteAllReceipts.mutate(ids);
      setSelectedIds(new Set());
    }
  };

  const handleDeleteAll = () => {
    if (allIds.length === 0) return;
    if (confirm(`Delete all ${allIds.length} receipts? This cannot be undone.`)) {
      deleteAllReceipts.mutate(allIds);
      setSelectedIds(new Set());
    }
  };

  const showSkeleton = isLoading || (isFetching && isPlaceholderData && (!receipts || receipts.length === 0));

  if (showSkeleton) {
    return (
      <div className="min-h-screen bg-slate-50 p-4 max-w-lg mx-auto space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full rounded-3xl" />
        <Skeleton className="h-40 w-full rounded-3xl" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-8">
      <header className="bg-white border-b border-slate-200 px-4 py-3">
        <div className="max-w-lg mx-auto flex items-center gap-3">
          <Link href="/">
            <button className="flex items-center justify-center w-9 h-9 rounded-full hover:bg-gray-100 transition-colors" data-testid="button-back-home">
              <Home className="w-5 h-5 text-[#64748B]" />
            </button>
          </Link>
          <h1 className="text-lg font-bold text-slate-900" data-testid="text-history-title">
            Receipt History
          </h1>
        </div>
      </header>
      <div className="px-4 pt-4 pb-4">
        <div className="max-w-lg mx-auto">
          <p className="text-sm text-slate-500">Track payments across all your receipts</p>

          {allIds.length > 0 && (
            <div className="flex items-center justify-between mt-4 bg-white rounded-xl border border-slate-200 px-3 py-2.5">
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs h-7 px-2"
                  onClick={selectedIds.size === allIds.length ? deselectAll : selectAll}
                  data-testid="button-select-all"
                >
                  {selectedIds.size === allIds.length && allIds.length > 0 ? "Deselect All" : "Select All"}
                </Button>
                {selectedIds.size > 0 && (
                  <span className="text-xs text-slate-500" data-testid="text-selected-count">{selectedIds.size} selected</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {selectedIds.size > 0 ? (
                  <Button
                    size="sm"
                    variant="destructive"
                    className="h-7 text-xs rounded-lg"
                    onClick={handleDeleteSelected}
                    disabled={deleteAllReceipts.isPending}
                    data-testid="button-delete-selected"
                  >
                    <Trash2 className="w-3 h-3 mr-1" />
                    Delete ({selectedIds.size})
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs text-red-500 border-red-200 hover:bg-red-50 hover:text-red-600 rounded-lg"
                    onClick={handleDeleteAll}
                    disabled={deleteAllReceipts.isPending}
                    data-testid="button-delete-all-receipts"
                  >
                    <Trash2 className="w-3 h-3 mr-1" />
                    Delete
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 space-y-4">
        {(!receipts || receipts.length === 0) ? (
          <div className="text-center py-16 text-slate-400">
            <Receipt className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p className="font-medium">No receipts yet.</p>
            <p className="text-sm mt-1">Create your first receipt to get started.</p>
          </div>
        ) : (
          receipts.map((receipt: any) => {
            const paidCount = receipt.people.filter((p: Person) => p.paidStatus).length;
            const totalPeople = receipt.people.length;
            const allPaid = totalPeople > 0 && paidCount === totalPeople;
            const grandTotal = receipt.people.reduce((sum: number, person: Person) => {
              const { total } = calculatePersonTotal(person, receipt.items, receipt.assignments, receipt.tax, receipt.serviceFee);
              return sum + total;
            }, 0);

            const owned = isReceiptOwner(receipt.id);
            const isSelected = selectedIds.has(receipt.id);
            const hostPerson = getHostPerson(receipt);
            return (
              <SwipeableCard
                key={receipt.id}
                receiptId={receipt.id}
                onDelete={() => deleteReceipt.mutate({ id: receipt.id })}
              >
                <div className={`bg-white rounded-3xl shadow-sm border overflow-hidden transition-colors ${isSelected ? 'border-primary/40 bg-primary/5' : 'border-slate-100'}`} data-testid={`receipt-card-${receipt.id}`}>
                  <div className="p-4 flex items-center justify-between">
                    <button
                      className="mr-3 shrink-0"
                      onClick={() => toggleSelect(receipt.id)}
                      data-testid={`checkbox-select-${receipt.id}`}
                    >
                      {isSelected ? (
                        <CheckSquare className="w-5 h-5 text-primary" />
                      ) : (
                        <Square className="w-5 h-5 text-slate-300" />
                      )}
                    </button>
                    <Link href={`/receipt/${receipt.id}`} className="flex items-center gap-3 flex-1 cursor-pointer">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${allPaid ? 'bg-emerald-100' : 'bg-primary/10'}`}>
                        <Receipt className={`w-5 h-5 ${allPaid ? 'text-emerald-600' : 'text-primary'}`} />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 text-sm">{receipt.title}</h3>
                        <div className="flex items-center gap-3 text-xs text-slate-400 mt-0.5">
                          {hostPerson && (
                            <span className="flex items-center gap-1" data-testid={`text-host-${receipt.id}`}>
                              <Crown className="w-3 h-3" />
                              {hostPerson.name}
                            </span>
                          )}
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {receipt.createdAt ? new Date(receipt.createdAt).toLocaleDateString() : 'N/A'}
                          </span>
                          <span className="flex items-center gap-1">
                            <Users className="w-3 h-3" />
                            {totalPeople}
                          </span>
                        </div>
                      </div>
                    </Link>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <p className="font-bold text-primary text-sm" data-testid={`text-receipt-total-${receipt.id}`}>${(grandTotal / 100).toFixed(2)}</p>
                        <p className={`text-[10px] font-medium mt-0.5 ${allPaid ? 'text-emerald-600' : 'text-amber-500'}`}>
                          {allPaid ? 'All Paid' : `${paidCount}/${totalPeople} Paid`}
                        </p>
                      </div>
                      <Link href={`/receipt/${receipt.id}`}>
                        <ChevronRight className="w-4 h-4 text-slate-300" />
                      </Link>
                    </div>
                  </div>

                  {totalPeople > 0 && (
                    <div className="border-t border-slate-100 px-4 py-3 space-y-2">
                      {receipt.people.map((person: Person) => {
                        const { total } = calculatePersonTotal(person, receipt.items, receipt.assignments, receipt.tax, receipt.serviceFee);
                        return (
                          <div key={person.id} className="flex items-center justify-between" data-testid={`history-person-${person.id}`}>
                            <div className="flex items-center gap-2">
                              {owned ? (
                                <button
                                  onClick={(e) => {
                                    e.preventDefault();
                                    togglePaid(person.id, receipt.id, person.paidStatus);
                                  }}
                                  className="flex items-center gap-2"
                                  data-testid={`button-toggle-paid-${person.id}`}
                                >
                                  {person.paidStatus ? (
                                    <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                                  ) : (
                                    <Circle className="w-5 h-5 text-slate-300" />
                                  )}
                                  <Avatar className="h-6 w-6">
                                    <AvatarFallback className="text-xs font-bold bg-slate-100 text-slate-600">
                                      {person.name.charAt(0)}
                                    </AvatarFallback>
                                  </Avatar>
                                  <span className={`text-sm font-medium ${person.paidStatus ? 'text-slate-400 line-through' : 'text-slate-700'}`}>
                                    {person.name}
                                  </span>
                                </button>
                              ) : (
                                <div className="flex items-center gap-2">
                                  {person.paidStatus ? (
                                    <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                                  ) : (
                                    <Circle className="w-5 h-5 text-slate-300" />
                                  )}
                                  <Avatar className="h-6 w-6">
                                    <AvatarFallback className="text-xs font-bold bg-slate-100 text-slate-600">
                                      {person.name.charAt(0)}
                                    </AvatarFallback>
                                  </Avatar>
                                  <span className={`text-sm font-medium ${person.paidStatus ? 'text-slate-400 line-through' : 'text-slate-700'}`}>
                                    {person.name}
                                  </span>
                                </div>
                              )}
                            </div>
                            <span className={`text-sm font-bold ${person.paidStatus ? 'text-emerald-500' : 'text-slate-900'}`} data-testid={`text-history-total-${person.id}`}>
                              ${(total / 100).toFixed(2)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {receipt.title && receipt.title.trim() !== '' && receipt.title.trim().toLowerCase() !== 'scanned receipt' && (
                    <div className="border-t border-slate-100 px-4 py-2.5">
                      <button
                        type="button"
                        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-black bg-transparent hover:bg-slate-100 active:bg-slate-100 rounded-full px-3 py-1.5 transition-colors"
                        onClick={(e) => { e.stopPropagation(); setLocationSheetTitle(receipt.title); }}
                        data-testid={`link-open-location-${receipt.id}`}
                      >
                        <MapPin className="w-3.5 h-3.5 text-red-500" />
                        Open location
                      </button>
                    </div>
                  )}
                </div>
              </SwipeableCard>
            );
          })
        )}
      </div>

      {locationSheetTitle && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          onClick={() => setLocationSheetTitle(null)}
          data-testid="location-sheet-backdrop"
        >
          <div className="absolute inset-0 bg-black/40" />
          <div
            className="relative w-full max-w-lg mx-auto px-4 pb-6 space-y-2 animate-in slide-in-from-bottom duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-white rounded-2xl overflow-hidden shadow-xl">
              <p className="text-center text-xs text-slate-400 py-2.5 border-b border-slate-100">Open "{locationSheetTitle}"</p>
              <button
                type="button"
                className="w-full py-3.5 text-center text-base font-medium text-blue-600 hover:bg-slate-50 active:bg-slate-100 border-b border-slate-100"
                onClick={() => {
                  window.open(`https://maps.apple.com/?q=${encodeURIComponent(locationSheetTitle)}`, "_blank");
                  setLocationSheetTitle(null);
                }}
                data-testid="button-open-apple-maps"
              >
                Apple Maps
              </button>
              <button
                type="button"
                className="w-full py-3.5 text-center text-base font-medium text-blue-600 hover:bg-slate-50 active:bg-slate-100"
                onClick={() => {
                  window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(locationSheetTitle)}`, "_blank");
                  setLocationSheetTitle(null);
                }}
                data-testid="button-open-google-maps"
              >
                Google Maps
              </button>
            </div>
            <button
              type="button"
              className="w-full py-3.5 text-center text-base font-semibold text-blue-600 bg-white rounded-2xl shadow-xl hover:bg-slate-50 active:bg-slate-100"
              onClick={() => setLocationSheetTitle(null)}
              data-testid="button-location-sheet-cancel"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
