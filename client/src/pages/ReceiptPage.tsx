import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { snapAutoGratPct } from "@shared/tip-utils";
import { getFoodAvatar } from "@/utils/getFoodAvatar";
import { useRoute, Link } from "wouter";
import { useLocation } from "wouter";
import { useReceipt, useUpdateAssignments, useDeleteItem, useUpdateItem, useDeletePerson, useUpdatePerson, useDeleteReceipt, useUpdateReceipt } from "@/hooks/use-receipts";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { 
  Users, 
  Receipt as ReceiptIcon, 
  Wallet, 
  Trash2, 
  AlertCircle,
  Share2,
  CheckCircle2,
  Circle,
  Home,
  Pencil,
  Check,
  Percent,
  DollarSign,
  ChevronDown,
  ShoppingBag,
  CheckSquare,
  MessageSquare,
  QrCode,
  Settings,
  Image,
  Crown,
  Copy,
  MoreVertical,
  Camera,
  Link2,
  ArrowLeft,
  ArrowRightLeft,
  Smartphone,
  X,
  User,
  Send,
  ExternalLink,
  Heart,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AddPersonDialog } from "@/components/AddPersonDialog";
import { AddFromGroupDialog } from "@/components/AddFromGroupDialog";
import { AddItemDialog } from "@/components/AddItemDialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { QRCodeSVG } from "qrcode.react";
import { motion, AnimatePresence } from "framer-motion";
import { Label } from "@/components/ui/label";
import { type Item, type Person, type ItemAssignment, type Treat } from "@shared/schema";
import { api, buildUrl } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import { ToastAction } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { queryClient } from "@/lib/queryClient";
import { SiApple, SiVenmo } from "react-icons/si";
import { isReceiptOwner, getMyPersonId, markReceiptAsOwned, getHostToken, getHostPerson } from "@/lib/host-utils";
import { useNumericPrompt } from "@/components/NumericPromptDialog";

function getCcFeeTotal(receipt: { creditCardFeeMode: string; creditCardFeePercent: number; creditCardFeeFlat: number; serviceFee: number }, itemsSubtotal: number): number {
  if (receipt.creditCardFeeMode === "fixed") return receipt.creditCardFeeFlat;
  const base = itemsSubtotal + receipt.serviceFee;
  return base * (receipt.creditCardFeePercent / 10000);
}

function formatCcFeeLabel(receipt: { creditCardFeeMode: string; creditCardFeePercent: number; creditCardFeeFlat: number }): string {
  if (receipt.creditCardFeeMode === "fixed") return "CC Fee";
  const pct = receipt.creditCardFeePercent;
  return `CC Fee (${(pct / 100).toFixed(pct % 100 === 0 ? 0 : pct % 10 === 0 ? 1 : 2)}%)`;
}

function hasCcFee(receipt: { creditCardFeeMode: string; creditCardFeePercent: number; creditCardFeeFlat: number }): boolean {
  return receipt.creditCardFeeMode === "fixed" ? receipt.creditCardFeeFlat > 0 : receipt.creditCardFeePercent > 0;
}

export default function ReceiptPage() {
  const [, params] = useRoute("/receipt/:id");
  const id = parseInt(params?.id || "0");
  const { data: receipt, isLoading, error } = useReceipt(id);
  const [smartLanding, setSmartLanding] = useState(false);
  const [activeTab, setActiveTab] = useState(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const tabParam = urlParams.get("tab");
    const receiptId = parseInt(params?.id || "0");
    if (tabParam) {
      urlParams.delete("tab");
      const newSearch = urlParams.toString();
      window.history.replaceState({}, "", window.location.pathname + (newSearch ? `?${newSearch}` : ""));
      if (tabParam === "smart") {
        sessionStorage.setItem(`pendingTab-${receiptId}`, "smart");
        return "items";
      }
      if (["items", "people", "summary"].includes(tabParam)) {
        sessionStorage.setItem(`pendingTab-${receiptId}`, tabParam);
        return tabParam;
      }
    }
    const pending = sessionStorage.getItem(`pendingTab-${receiptId}`);
    if (pending && ["items", "people", "summary"].includes(pending)) {
      sessionStorage.removeItem(`pendingTab-${receiptId}`);
      return pending;
    }
    if (pending === "smart") {
      return "items";
    }
    return "items";
  });
  const [showQR, setShowQR] = useState(false);
  const [showEditReceipt, setShowEditReceipt] = useState(false);
  const [showReceiptImage, setShowReceiptImage] = useState(false);
  const [showTransferHost, setShowTransferHost] = useState(false);
  const [showChangeHost, setShowChangeHost] = useState(false);
  const [editingAutoGrat, setEditingAutoGrat] = useState(false);
  const [editAutoGratValue, setEditAutoGratValue] = useState("");
  const [, navigate] = useLocation();
  const deleteReceipt = useDeleteReceipt();
  const updateReceipt = useUpdateReceipt();
  const { toast } = useToast();

  useEffect(() => {
    if (id) localStorage.setItem("splitsmart_last_receipt", String(id));
  }, [id]);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const hostParam = urlParams.get("host");
    if (!hostParam || !id) return;
    fetch(`/api/receipts/${id}/verify-host`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: hostParam }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.valid) {
          markReceiptAsOwned(id, hostParam);
          const url = new URL(window.location.href);
          url.searchParams.delete("host");
          window.history.replaceState({}, "", url.pathname);
        }
      })
      .catch(() => {});
  }, [id]);

  const isHost = isReceiptOwner(id);
  const myPersonId = getMyPersonId(id);
  const hostPerson = receipt ? getHostPerson(receipt) : null;
  const hasTransferredHost = isHost && hostPerson && myPersonId && hostPerson.id !== myPersonId;

  useEffect(() => {
    const pending = sessionStorage.getItem(`pendingTab-${id}`);
    if (pending === "smart" && !isLoading && receipt && myPersonId) {
      sessionStorage.removeItem(`pendingTab-${id}`);
      const myAssignments = (receipt.assignments || []).some((a: any) => a.personId === myPersonId);
      if (myAssignments) {
        setActiveTab("summary");
      } else {
        setSmartLanding(true);
        setActiveTab("items");
      }
    }
  }, [isLoading, receipt, myPersonId, id]);

  useEffect(() => {
    if (smartLanding && receipt && myPersonId) {
      const hasMyAssignments = (receipt.assignments || []).some((a: any) => a.personId === myPersonId);
      if (hasMyAssignments) {
        setSmartLanding(false);
      }
    }
  }, [smartLanding, receipt, myPersonId]);

  useEffect(() => {
    if (!isLoading && receipt && !isHost && !myPersonId) {
      const hasHostParam = new URLSearchParams(window.location.search).has("host");
      const isViewOnly = sessionStorage.getItem(`viewOnly-${id}`) === "true";
      if (!hasHostParam && !isViewOnly) {
        const pending = sessionStorage.getItem(`pendingTab-${id}`);
        const tabQuery = pending ? `?tab=${pending}` : "";
        navigate(`/receipt/${id}/join${tabQuery}`);
      }
    }
  }, [isLoading, receipt, isHost, myPersonId, id, navigate]);

  if (isLoading) return <LoadingState />;
  if (error || !receipt) return <ErrorState />;

  const myPerson = myPersonId ? receipt.people.find((p: Person) => p.id === myPersonId) : null;

  return (
    <div className="min-h-screen bg-slate-50 pb-[84px] overflow-x-hidden pt-[60px]">
      <header className="bg-white border-b border-[var(--border-light)] fixed top-0 left-0 right-0 z-10">
        <div className="max-w-2xl mx-auto flex items-center justify-between px-4 h-[60px]">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="min-w-0">
              <h1 className="text-[16px] font-semibold text-[var(--text-primary)] truncate leading-tight" data-testid="text-receipt-title">{receipt.title}</h1>
              <div className="flex items-center gap-0 mt-0.5">
                {isHost && (
                  <>
                    <span className="inline-flex items-center text-[11px] font-medium text-[var(--green-primary)] bg-[var(--green-bg)] px-1.5 py-0 rounded" data-testid="badge-host">Host</span>
                    <span className="text-[12px] text-[#64748B] mx-1.5">•</span>
                  </>
                )}
                <span className="text-[12px] text-[#64748B]">
                  {new Date(receipt.createdAt || "").toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
          <button
            className="flex items-center justify-center w-9 h-9 rounded-full hover:bg-gray-100 transition-colors"
            onClick={() => { window.location.href = "/"; }}
            data-testid="button-home"
          >
            <Home className="w-5 h-5 text-[#64748B]" />
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center justify-center w-9 h-9 rounded-full hover:bg-gray-100 transition-colors" data-testid="button-header-menu">
                <MoreVertical className="w-5 h-5 text-[#64748B]" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52 rounded-xl shadow-lg border border-gray-200 p-1 bg-white">
              {receipt.receiptImageUrl ? (
                <DropdownMenuItem className="rounded-lg text-[13px] text-gray-700 gap-2.5 py-2.5 cursor-pointer" onClick={() => setShowReceiptImage(true)} data-testid="menu-view-receipt-image">
                  <Image className="w-4 h-4 text-gray-400" />
                  View Receipt Photo
                </DropdownMenuItem>
              ) : isHost ? (
                <DropdownMenuItem className="rounded-lg text-[13px] text-gray-700 gap-2.5 py-2.5 cursor-pointer" onClick={() => {
                  const fileInput = document.createElement("input");
                  fileInput.type = "file";
                  fileInput.accept = "image/*";
                  fileInput.onchange = (e) => {
                    const file = (e.target as HTMLInputElement).files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      const base64 = (reader.result as string).split(",")[1];
                      fetch("/api/receipt-image/upload", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ receiptId: id, image: base64 }),
                      }).then(() => {
                        toast({ title: "Photo uploaded!" });
                        window.location.reload();
                      });
                    };
                    reader.readAsDataURL(file);
                  };
                  fileInput.click();
                }} data-testid="menu-add-receipt-photo">
                  <Camera className="w-4 h-4 text-gray-400" />
                  Add Receipt Photo
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem className="rounded-lg text-[13px] text-gray-700 gap-2.5 py-2.5 cursor-pointer" onClick={() => {
                const joinUrl = `${window.location.origin}/receipt/${id}/join`;
                navigator.clipboard.writeText(joinUrl);
                toast({ title: "Link copied!", description: "Share it with your friends to split the bill." });
              }} data-testid="button-share">
                <Share2 className="w-4 h-4 text-gray-400" />
                Share Bill
              </DropdownMenuItem>
              {isHost && (
                <DropdownMenuItem className="rounded-lg text-[13px] text-gray-700 gap-2.5 py-2.5 cursor-pointer" onClick={() => setShowEditReceipt(true)} data-testid="button-edit-receipt">
                  <Settings className="w-4 h-4 text-gray-400" />
                  Edit Tax, Fees & Tip
                </DropdownMenuItem>
              )}
              {isHost && (
                <DropdownMenuItem className="rounded-lg text-[13px] text-gray-700 gap-2.5 py-2.5 cursor-pointer" onClick={() => setShowTransferHost(true)} data-testid="button-transfer-host">
                  <Crown className="w-4 h-4 text-gray-400" />
                  Share Host Access
                </DropdownMenuItem>
              )}
              {isHost && receipt.people.length > 1 && (
                <DropdownMenuItem className="rounded-lg text-[13px] text-gray-700 gap-2.5 py-2.5 cursor-pointer" onClick={() => setShowChangeHost(true)} data-testid="button-change-host">
                  <ArrowRightLeft className="w-4 h-4 text-gray-400" />
                  Transfer Host
                </DropdownMenuItem>
              )}
              {isHost && (
                <>
                  <DropdownMenuSeparator className="my-1" />
                  <DropdownMenuItem className="rounded-lg text-[13px] text-red-500 gap-2.5 py-2.5 cursor-pointer focus:text-red-500 focus:bg-red-50" onClick={() => {
                    if (confirm(`Delete "${receipt.title}"? This cannot be undone.`)) {
                      deleteReceipt.mutate({ id }, { onSuccess: () => navigate("/") });
                    }
                  }} data-testid="button-delete-receipt">
                    <Trash2 className="w-4 h-4" />
                    Delete Bill
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          </div>
        </div>
      </header>

      {!isHost && myPerson && (
        <div className="max-w-2xl mx-auto px-4 mt-3 mb-1" data-testid="identity-banner">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F0FDF4] border border-[#DCFCE7]">
            <User className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
            <span className="text-[13px] font-medium text-[var(--text-secondary)]">You're viewing this bill as <span className="font-bold text-[var(--text-primary)]">{myPerson.name}</span></span>
          </div>
        </div>
      )}

      {showEditReceipt && (
        <EditReceiptDialog
          receiptId={id}
          title={receipt.title}
          tax={receipt.tax}
          serviceFee={receipt.serviceFee}
          creditCardFeePercent={receipt.creditCardFeePercent}
          creditCardFeeFlat={receipt.creditCardFeeFlat}
          creditCardFeeMode={receipt.creditCardFeeMode}
          taxOnCcFee={receipt.taxOnCcFee}
          tableTipAmount={receipt.tableTipAmount}
          tableTipMode={receipt.tableTipMode}
          tableTipSplitMethod={receipt.tableTipSplitMethod}
          autoGratuity={receipt.autoGratuity || 0}
          people={receipt.people}
          items={receipt.items}
          onClose={() => setShowEditReceipt(false)}
        />
      )}

      {showTransferHost && (
        <Dialog open onOpenChange={(open) => !open && setShowTransferHost(false)}>
          <DialogContent className="sm:max-w-[400px] rounded-3xl">
            <DialogHeader>
              <DialogTitle className="font-display text-xl flex items-center gap-2">
                <Crown className="w-5 h-5 text-amber-500" />
                Share Host Access
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <p className="text-sm text-slate-600">
                Share this link with someone to give them host access. They'll be able to edit items, fees, and manage the receipt.
              </p>
              <div className="flex gap-2">
                <Input
                  readOnly
                  value={`${window.location.origin}/receipt/${id}?host=${getHostToken(id) || ""}`}
                  className="text-xs font-mono"
                  data-testid="input-host-link"
                />
                <Button
                  size="icon"
                  className="shrink-0"
                  onClick={() => {
                    navigator.clipboard.writeText(`${window.location.origin}/receipt/${id}?host=${getHostToken(id) || ""}`);
                    toast({ title: "Host link copied!", description: "Anyone with this link can edit the receipt." });
                  }}
                  data-testid="button-copy-host-link"
                >
                  <Copy className="w-4 h-4" />
                </Button>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
                <p className="text-xs text-amber-800">
                  Anyone who opens this link will gain host privileges and can edit the receipt, add/remove people and items, and manage fees.
                </p>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {showChangeHost && (
        <Dialog open onOpenChange={(open) => !open && setShowChangeHost(false)}>
          <DialogContent className="sm:max-w-[400px] rounded-3xl p-0 overflow-hidden">
            <div className="px-6 pt-6 pb-2">
              <DialogHeader>
                <DialogTitle className="font-display text-xl flex items-center gap-2">
                  <ArrowRightLeft className="w-5 h-5 text-primary" />
                  Transfer Host
                </DialogTitle>
              </DialogHeader>
              <p className="text-sm text-slate-500 mt-2">
                Choose who guests should pay. This person will be shown as the host on the bill.
              </p>
            </div>
            <div className="px-6 pb-6 space-y-2">
              {receipt.people.map((person: any) => {
                const currentHost = getHostPerson(receipt);
                const isCurrentHost = currentHost?.id === person.id;
                const initials = person.name.charAt(0).toUpperCase();
                return (
                  <button
                    key={person.id}
                    onClick={async () => {
                      if (isCurrentHost) return;
                      const oldHost = currentHost;
                      updateReceipt.mutate(
                        { id, hostPersonId: person.id },
                        {
                          onSuccess: async () => {
                            const token = getHostToken(id);
                            const hdrs: Record<string, string> = { "Content-Type": "application/json" };
                            if (token) hdrs["x-host-token"] = token;
                            try {
                              await fetch(`/api/people/${person.id}`, { method: "PATCH", headers: hdrs, body: JSON.stringify({ paidStatus: true }) });
                              if (oldHost) {
                                await fetch(`/api/people/${oldHost.id}`, { method: "PATCH", headers: hdrs, body: JSON.stringify({ paidStatus: false }) });
                              }
                            } catch {}
                            toast({ title: "Host transferred", description: `${person.name} is now the host. Share the host link so they can edit.` });
                            setShowChangeHost(false);
                            setShowTransferHost(true);
                          },
                        }
                      );
                    }}
                    disabled={updateReceipt.isPending}
                    className={cn(
                      "w-full flex items-center gap-3 px-4 py-3.5 rounded-xl border transition-all text-left",
                      isCurrentHost
                        ? "bg-primary/5 border-primary"
                        : "bg-white border-slate-200 hover:border-primary/40 hover:shadow-sm active:scale-[0.98]"
                    )}
                    data-testid={`button-select-host-${person.id}`}
                  >
                    <div className={cn(
                      "w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold shrink-0",
                      isCurrentHost ? "bg-primary/10 text-primary" : "bg-slate-100 text-slate-500"
                    )}>
                      {initials}
                    </div>
                    <span className="text-[15px] font-semibold text-slate-800 flex-1">{person.name}</span>
                    {isCurrentHost && (
                      <span className="text-xs font-medium text-primary bg-primary/10 px-2 py-1 rounded-full">Host</span>
                    )}
                  </button>
                );
              })}
            </div>
          </DialogContent>
        </Dialog>
      )}

      <Dialog open={showReceiptImage} onOpenChange={setShowReceiptImage}>
        <DialogContent className="sm:max-w-[500px] p-0 max-h-[85vh] flex flex-col overflow-hidden bg-black border-black top-[50%] translate-y-[-50%] [&>button]:text-white [&>button[data-state=open]]:text-white">
          <DialogHeader className="p-4 pb-2 shrink-0">
            <DialogTitle className="font-display text-white">Original Receipt</DialogTitle>
          </DialogHeader>
          {receipt.receiptImageUrl && (
            <>
              <div className="px-4 flex-1 min-h-0 overflow-y-auto flex flex-col items-center">
                <img
                  src={receipt.receiptImageUrl}
                  alt="Original receipt"
                  className="rounded-xl shadow-sm object-contain w-full max-h-full"
                  data-testid="img-receipt-photo"
                />
              </div>
              <div className="px-4 pb-4 pt-3 shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await fetch(receipt.receiptImageUrl);
                      if (!res.ok) throw new Error("Download failed");
                      const blob = await res.blob();
                      const contentType = blob.type || "image/jpeg";
                      const ext = contentType.split("/")[1]?.replace("jpeg", "jpg") || "jpg";
                      const fileName = `receipt-${id}.${ext}`;
                      const file = new File([blob], fileName, { type: contentType });
                      if (navigator.canShare?.({ files: [file] })) {
                        await navigator.share({ files: [file] });
                        return;
                      }
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = fileName;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      URL.revokeObjectURL(url);
                    } catch (err) {
                      if (err instanceof DOMException && err.name === "AbortError") return;
                      window.open(receipt.receiptImageUrl, "_blank");
                    }
                  }}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-white/10 border border-white/20 text-white font-semibold text-sm py-2.5 hover:bg-white/20 transition-colors cursor-pointer"
                  data-testid="button-download-receipt"
                >
                  <Share2 className="w-4 h-4" />
                  Save to Photos
                </button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <div className="max-w-2xl mx-auto p-4">
        <Tabs value={activeTab} onValueChange={(tab) => {
          if (tab === "items") {
            window.scrollTo(0, 0);
            document.documentElement.scrollTop = 0;
            document.body.scrollTop = 0;
          }
          setActiveTab(tab);
        }} className="w-full">
          
          <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2 }}
          >

          {activeTab === "items" && (
          <TabsContent value="items" className="space-y-0 mt-0" forceMount>
            {smartLanding && myPersonId && !(receipt.assignments || []).some((a: any) => a.personId === myPersonId) && (
              <div className="flex items-center gap-2.5 mx-1 mb-2 px-3.5 py-2.5 rounded-xl bg-blue-50 border border-blue-200" data-testid="smart-landing-prompt">
                <ShoppingBag className="w-4 h-4 text-blue-500 shrink-0" />
                <span className="text-[13px] text-blue-800 font-medium">Tap items below to add them to your share</span>
              </div>
            )}
            {receipt.items.length > 0 && (
              <p className="text-[13px] text-[#64748B] px-1 mb-1.5" data-testid="text-items-helper">
                Tap items to assign who ordered them
              </p>
            )}
            {receipt.items.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 px-4" data-testid="empty-state-items">
                <div className="w-16 h-16 rounded-full bg-slate-50 flex items-center justify-center mb-4">
                  <ShoppingBag className="w-8 h-8 text-slate-300" />
                </div>
                <h3 className="text-[15px] font-semibold text-slate-700 mb-1">No items yet</h3>
                <p className="text-[13px] text-slate-400 text-center max-w-[220px] mb-5">Add your first item to start splitting the bill</p>
                {isHost && <AddItemDialog receiptId={id} />}
              </div>
            ) : (
            <div className="grid grid-cols-1 gap-[2px]">
              <ItemCardList
                items={receipt.items}
                people={receipt.people}
                assignments={receipt.assignments}
                treats={receipt.treats || []}
                receiptId={id}
                isHost={isReceiptOwner(id)}
                myPersonId={myPersonId}
              />
              {isHost && <AddItemDialog receiptId={id} />}

              {isHost && receipt.items.length > 0 && receipt.people.length > 0 && (
                <SplitEvenlyButton receiptId={id} items={receipt.items} people={receipt.people} receipt={receipt} />
              )}
            </div>
            )}

            {isHost && receipt.items.length > 0 && receipt.tax === 0 && receipt.serviceFee === 0 && !hasCcFee(receipt) && (
              <>
              <div className="h-px bg-[var(--border-light)] my-2" />
              <button
                onClick={() => setShowEditReceipt(true)}
                className="w-full bg-[#F8FAFC] border border-dashed border-[#CBD5E1] rounded-lg p-2.5 flex items-center gap-2.5 hover:bg-slate-100 transition-colors"
                data-testid="button-setup-fees"
              >
                <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
                  <Settings className="w-4 h-4 text-[#64748B]" />
                </div>
                <div className="text-left">
                  <p className="text-[13px] font-medium text-slate-700">Set up tax & fees</p>
                  <p className="text-[11px] text-[#64748B] mt-0.5">Add tax, service fee, or credit card surcharge</p>
                </div>
              </button>
              </>
            )}

            {receipt.items.length > 0 && (() => {
              const itemsSubtotal = receipt.items.reduce((sum: number, item: Item) => sum + item.price, 0);
              const ccFeeAmount = getCcFeeTotal(receipt, itemsSubtotal);
              const taxDenom = itemsSubtotal + receipt.serviceFee;
              const extraTaxOnCc = receipt.taxOnCcFee && taxDenom > 0 ? (receipt.tax / taxDenom) * ccFeeAmount : 0;
              const totalTax = receipt.tax + extraTaxOnCc;
              const tipTotal = receipt.people.reduce((sum: number, person: Person) => {
                let personSubtotal = 0;
                receipt.items.forEach((item: Item) => {
                  const assigns = receipt.assignments.filter((a: any) => a.itemId === item.id);
                  const personAssign = assigns.find((a: any) => a.personId === person.id);
                  if (personAssign) {
                    const totalQ = assigns.reduce((s: number, a: any) => s + (a.quantity || 1), 0);
                    const pQ = personAssign.quantity || 1;
                    personSubtotal += (item.price / totalQ) * pQ;
                  }
                });
                if (person.tipMode === "fixed" && person.tipFixedAmount > 0) return sum + person.tipFixedAmount;
                if (person.tipPercentage > 0) return sum + personSubtotal * (person.tipPercentage / 100);
                return sum;
              }, 0);
              const autoGrat = receipt.autoGratuity || 0;
              const tableTipTotal = receipt.tableTipMode === "fixed"
                ? (receipt.tableTipAmount || 0)
                : itemsSubtotal * ((receipt.tableTipAmount || 0) / 100);
              const grandTotal = itemsSubtotal + totalTax + receipt.serviceFee + autoGrat + ccFeeAmount + tipTotal + tableTipTotal;
              return (
              <div className="bg-white rounded-xl border border-[#F1F5F9] overflow-hidden mt-1" data-testid="items-totals">
                <div className="px-3 py-1.5 space-y-0">
                  <div className="flex justify-between items-center py-0.5">
                    <span className="text-[13px] font-medium text-slate-700">Subtotal</span>
                    <span className="text-[13px] text-slate-800 font-semibold" data-testid="text-items-subtotal">
                      ${(itemsSubtotal / 100).toFixed(2)}
                    </span>
                  </div>
                  {(receipt.tax > 0 || isHost) && (
                    <div className="flex justify-between items-center py-0.5">
                      <span className="text-[12px] text-[#94A3B8]">Tax{receipt.tax > 0 && itemsSubtotal > 0 && <span className="text-amber-600 font-medium"> ({(() => { const p = (receipt.tax / itemsSubtotal) * 100; return p % 1 === 0 ? p.toFixed(0) : p.toFixed(1); })()}%)</span>}</span>
                      <span className={cn("text-[12px]", receipt.tax > 0 ? "text-slate-600" : "text-slate-300")} data-testid="text-items-tax">
                        ${(totalTax / 100).toFixed(2)}
                      </span>
                    </div>
                  )}
                  {receipt.serviceFee > 0 && (
                    <div className="flex justify-between items-center py-0.5">
                      <span className="text-[12px] text-[#94A3B8]">Service Fee</span>
                      <span className="text-[12px] text-slate-600" data-testid="text-items-fee">
                        ${(receipt.serviceFee / 100).toFixed(2)}
                      </span>
                    </div>
                  )}
                  {autoGrat > 0 && (
                    <div className="flex justify-between items-center py-0.5">
                      <span className="text-[12px] text-[#94A3B8]">Tip included{itemsSubtotal > 0 && (() => { const pct = snapAutoGratPct(autoGrat, itemsSubtotal, receipt.serviceFee || 0, totalTax); return pct ? <span className="text-amber-600 font-medium"> ({pct}%)</span> : null; })()}</span>
                      {editingAutoGrat ? (
                        <form
                          className="flex items-center gap-1"
                          onSubmit={(e) => {
                            e.preventDefault();
                            const cents = Math.round(parseFloat(editAutoGratValue) * 100);
                            if (!isNaN(cents) && cents >= 0) {
                              updateReceipt.mutate({ id: receipt.id, autoGratuity: cents });
                            }
                            setEditingAutoGrat(false);
                          }}
                          data-testid="form-edit-auto-grat"
                        >
                          <span className="text-[12px] text-slate-600">$</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            className="w-[72px] text-[12px] text-right border border-slate-300 rounded px-1 py-0.5 focus:outline-none focus:ring-1 focus:ring-primary"
                            value={editAutoGratValue}
                            onChange={(e) => setEditAutoGratValue(e.target.value)}
                            autoFocus
                            onBlur={() => {
                              const cents = Math.round(parseFloat(editAutoGratValue) * 100);
                              if (!isNaN(cents) && cents >= 0) {
                                updateReceipt.mutate({ id: receipt.id, autoGratuity: cents });
                              }
                              setEditingAutoGrat(false);
                            }}
                            data-testid="input-edit-auto-grat"
                          />
                        </form>
                      ) : (
                        <span
                          className="text-[12px] text-slate-600 cursor-pointer hover:text-primary transition-colors"
                          onClick={() => { if (isHost) { setEditAutoGratValue((autoGrat / 100).toFixed(2)); setEditingAutoGrat(true); } }}
                          data-testid="text-items-auto-grat"
                        >
                          ${(autoGrat / 100).toFixed(2)}
                        </span>
                      )}
                    </div>
                  )}
                  {hasCcFee(receipt) && ccFeeAmount > 0 && (
                    <div className="flex justify-between items-center py-0.5">
                      <span className="text-[12px] text-[#94A3B8]">{formatCcFeeLabel(receipt)}</span>
                      <span className="text-[12px] text-slate-600" data-testid="text-items-ccfee">
                        ${(ccFeeAmount / 100).toFixed(2)}
                      </span>
                    </div>
                  )}
                  {tipTotal > 0 && (() => {
                    const tipPctVal = itemsSubtotal > 0 ? (tipTotal / itemsSubtotal) * 100 : 0;
                    const tipPctStr = tipPctVal > 0 ? (tipPctVal % 1 === 0 ? tipPctVal.toFixed(0) : tipPctVal.toFixed(1)) : null;
                    return (
                      <div className="flex justify-between items-center py-0.5">
                        <span className="text-[12px] text-[#94A3B8]">{autoGrat > 0 ? "Additional Tip" : "Tip"}{tipPctStr && <span className="text-amber-600 font-medium"> ({tipPctStr}%)</span>}</span>
                        <span className="text-[12px] text-slate-600" data-testid="text-items-tip">${(tipTotal / 100).toFixed(2)}</span>
                      </div>
                    );
                  })()}
                  {tableTipTotal > 0 && (
                    <div className="flex justify-between items-center py-0.5">
                      <span className="text-[12px] text-[#94A3B8]">{(receipt.autoGratuity || 0) > 0 ? "Extra Tip" : "Tip"}{receipt.tableTipMode === "percentage" && ` (${receipt.tableTipAmount}%)`}</span>
                      <span className="text-[12px] text-slate-600" data-testid="text-items-table-tip">${(tableTipTotal / 100).toFixed(2)}</span>
                    </div>
                  )}
                  {isHost && (
                    <button
                      onClick={() => setShowEditReceipt(true)}
                      className="w-full flex items-center justify-center gap-1 pt-1.5 pb-0.5 text-[11px] text-[#94A3B8] font-medium hover:text-slate-600 transition-colors"
                      data-testid="button-edit-fees-inline"
                    >
                      <span className="text-xs">✏️</span>
                      Edit
                    </button>
                  )}
                </div>
                <div className="border-t border-[#F1F5F9] px-3 py-1.5 bg-[#FAFBFC]">
                  <div className="flex justify-between items-center">
                    <span className="text-[13px] font-semibold text-slate-800">Total</span>
                    <span className="text-[16px] font-bold text-slate-900" data-testid="text-items-total">
                      ${(grandTotal / 100).toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
              );
            })()}

            {receipt.items.length > 0 && receipt.people.length > 0 && (
              <Button
                size="lg"
                className="w-full text-base font-semibold"
                onClick={() => setActiveTab("summary")}
                data-testid="button-continue-to-total"
              >
                <CheckCircle2 className="mr-2 h-5 w-5" />
                Done — View Total
              </Button>
            )}

            <p className="text-xs text-slate-400 text-center pb-12 pt-1">
              Tap each item to select who's sharing it, then tap "Done" above.
            </p>
          </TabsContent>
          )}

          {activeTab === "people" && (
          <TabsContent value="people" className="space-y-2 mt-0" forceMount>
             {receipt.people.length === 0 ? (
               <div className="flex flex-col items-center justify-center py-16 px-4" data-testid="empty-state-people">
                 <div className="w-16 h-16 rounded-full bg-slate-50 flex items-center justify-center mb-4">
                   <Users className="w-8 h-8 text-slate-300" />
                 </div>
                 <h3 className="text-[15px] font-semibold text-slate-700 mb-1">No one here yet</h3>
                 <p className="text-[13px] text-slate-400 text-center max-w-[220px] mb-5">Add friends to split the bill with</p>
                 <div className="grid grid-cols-2 gap-2 w-full max-w-xs">
                   <AddPersonDialog receiptId={id} existingNames={[]} hasAutoGratuity={(receipt.autoGratuity || 0) > 0} />
                   <AddFromGroupDialog receiptId={id} existingPeople={[]} hasAutoGratuity={(receipt.autoGratuity || 0) > 0} />
                 </div>
               </div>
             ) : (
             (() => {
               const grouped = new Map<string, Person[]>();
               const ungrouped: Person[] = [];
               receipt.people.forEach((p: Person) => {
                 if (p.groupName) {
                   if (!grouped.has(p.groupName)) grouped.set(p.groupName, []);
                   grouped.get(p.groupName)!.push(p);
                 } else {
                   ungrouped.push(p);
                 }
               });
               return (
                 <div className="space-y-2">
                   {ungrouped.length > 0 && (
                     <div className="grid grid-cols-2 gap-1.5">
                       {ungrouped.map(person => (
                         <PersonCard key={person.id} person={person} receiptId={id} />
                       ))}
                     </div>
                   )}
                   {Array.from(grouped.entries()).map(([groupName, members]) => (
                     <div key={groupName} className="space-y-1">
                       <div className="flex items-center gap-1.5 px-1">
                         <Users className="w-3.5 h-3.5 text-slate-400" />
                         <span className="text-[13px] font-semibold text-slate-700">{groupName}</span>
                         <span className="text-xs text-slate-400">({members.length})</span>
                       </div>
                       <div className="grid grid-cols-2 gap-1.5">
                         {members.map(person => (
                           <PersonCard key={person.id} person={person} receiptId={id} />
                         ))}
                       </div>
                     </div>
                   ))}
                   <div className="grid grid-cols-2 gap-1.5">
                     <AddPersonDialog receiptId={id} existingNames={receipt.people.map((p: any) => p.name)} hasAutoGratuity={(receipt.autoGratuity || 0) > 0} />
                     <AddFromGroupDialog receiptId={id} existingPeople={receipt.people} hasAutoGratuity={(receipt.autoGratuity || 0) > 0} />
                   </div>
                 </div>
               );
             })()
             )}

             <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden p-2.5 space-y-1.5">
               <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Invite Guests</p>
               <div className="grid grid-cols-2 gap-2">
                 <Button
                   variant="outline"
                   className="flex flex-col items-center gap-1 rounded-xl py-2.5 border-2 font-semibold text-xs h-auto"
                   onClick={() => {
                     const receiptUrl = `${window.location.origin}/receipt/${id}/join`;
                     const message = `Join me to split the bill! Open this link: ${receiptUrl}`;
                     window.open(`sms:?body=${encodeURIComponent(message)}`, "_self");
                   }}
                   data-testid="button-invite-sms"
                 >
                   <MessageSquare className="h-5 w-5 text-slate-500" />
                   Text
                 </Button>
                 <Button
                   variant="outline"
                   className="flex flex-col items-center gap-1 rounded-xl py-2.5 border-2 font-semibold text-xs h-auto"
                   onClick={() => setShowQR(true)}
                   data-testid="button-show-qr"
                 >
                   <QrCode className="h-5 w-5 text-slate-500" />
                   QR Code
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
                       value={`${window.location.origin}/receipt/${id}/join`}
                       size={200}
                       level="H"
                       data-testid="qr-code"
                     />
                   </div>
                   <p className="text-sm text-muted-foreground text-center max-w-[250px]">
                     Have your friends scan this code to view and join the bill split.
                   </p>
                   <p className="text-xs text-slate-400 font-medium">{receipt.title}</p>
                 </div>
               </DialogContent>
             </Dialog>
          </TabsContent>
          )}

          {activeTab === "summary" && (
          <TabsContent value="summary" className="mt-0" forceMount>
            <SummaryView receipt={receipt} isHost={isHost} myPersonId={myPersonId} />
          </TabsContent>
          )}

          </motion.div>
          </AnimatePresence>

          {activeTab === "items" && receipt && receipt.items.length > 0 && (
            <div className="fixed bottom-16 left-0 right-0 h-12 bg-gradient-to-t from-white to-transparent pointer-events-none z-40" data-testid="items-scroll-fade" />
          )}

          <div className="fixed bottom-3 left-1/2 -translate-x-1/2 w-[85%] max-w-[360px] z-50">
            <TabsList className="grid w-full grid-cols-3 h-11 rounded-full shadow-xl bg-white/95 border border-black backdrop-blur-md">
              <TabsTrigger 
                value="people" 
                className="flex items-center justify-center gap-1.5 rounded-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-slate-500 transition-all duration-300"
                data-testid="tab-people"
              >
                <Users className="w-4 h-4" />
                <span className="text-[10px] font-medium">People</span>
              </TabsTrigger>
              <TabsTrigger 
                value="items" 
                className="flex items-center justify-center gap-1.5 rounded-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-slate-500 transition-all duration-300"
                data-testid="tab-items"
                onClick={() => {
                  window.scrollTo(0, 0);
                  document.documentElement.scrollTop = 0;
                  document.body.scrollTop = 0;
                }}
              >
                <ReceiptIcon className="w-4 h-4" />
                <span className="text-[10px] font-medium">Items</span>
              </TabsTrigger>
              <TabsTrigger 
                value="summary" 
                className="flex items-center justify-center gap-1.5 rounded-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-slate-500 transition-all duration-300"
                data-testid="tab-summary"
              >
                <Wallet className="w-4 h-4" />
                <span className="text-[10px] font-medium">Total</span>
              </TabsTrigger>
            </TabsList>
          </div>
        </Tabs>
      </div>
    </div>
  );
}

function ItemCardList({ items, people, assignments, treats, receiptId, isHost, myPersonId }: {
  items: Item[];
  people: Person[];
  assignments: any[];
  treats: Treat[];
  receiptId: number;
  isHost: boolean;
  myPersonId?: number;
}) {
  const [expandedItemId, setExpandedItemId] = useState<number | null>(null);

  return (
    <AnimatePresence>
      {items.map((item) => (
        <ItemCard
          key={item.id}
          item={item}
          people={people}
          assignments={assignments.filter(a => a.itemId === item.id)}
          treats={treats.filter(t => t.itemId === item.id)}
          receiptId={receiptId}
          isHost={isHost}
          myPersonId={myPersonId}
          expanded={expandedItemId === item.id}
          onToggle={() => setExpandedItemId(expandedItemId === item.id ? null : item.id)}
        />
      ))}
    </AnimatePresence>
  );
}

function ItemCard({ item, people, assignments, treats, receiptId, isHost, myPersonId, expanded, onToggle }: { 
  item: Item; 
  people: Person[]; 
  assignments: any[];
  treats: Treat[];
  receiptId: number; 
  isHost: boolean;
  myPersonId?: number;
  expanded: boolean;
  onToggle: () => void;
}) {
  const updateAssignments = useUpdateAssignments();
  const deleteItem = useDeleteItem();
  const updateItem = useUpdateItem();
  const { toast } = useToast();
  const deleteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { prompt: numericPrompt, dialog: numericPromptDialog } = useNumericPrompt();

  const editName = () => {
    if (!isHost) return;
    const result = window.prompt("Edit item name", item.name);
    if (result === null) return;
    const trimmed = result.trim();
    if (trimmed && trimmed !== item.name) {
      updateItem.mutate({ id: item.id, receiptId, name: trimmed });
    }
  };

  const editPrice = async () => {
    if (!isHost) return;
    const current = (item.price / 100).toFixed(2);
    const result = await numericPrompt(`Edit price ($)`, current);
    if (result === null) return;
    const dollars = parseFloat(result);
    if (isNaN(dollars)) return;
    const cents = Math.round(dollars * 100);
    if (cents !== item.price) {
      updateItem.mutate({ id: item.id, receiptId, price: cents });
    }
  };

  const assignedPersonIds = assignments.map(a => a.personId);
  const assignedPeople = people.filter(p => assignedPersonIds.includes(p.id));

  const totalQuantities = assignments.reduce((sum, a) => sum + (a.quantity || 1), 0);

  const sharePrice = assignedPersonIds.length > 0 ? item.price / totalQuantities : item.price;

  const [treatState, setTreatState] = useState<{ personId: number; qty: number; recipients: number[]; isEditing?: boolean } | null>(null);
  const [splitState, setSplitState] = useState<{ personId: number; qty: number; recipients: number[]; mode: "even" | "custom"; customQtys: Record<number, number> } | null>(null);
  const [expandedPersonId, setExpandedPersonId] = useState<number | null>(null);

  const handleTogglePerson = (personId: number) => {
    const newIds = assignedPersonIds.includes(personId)
      ? assignedPersonIds.filter(id => id !== personId)
      : [...assignedPersonIds, personId];
    
    const quantities: Record<string, number> = {};
    if (isHost) {
      assignments.forEach(a => { quantities[String(a.personId)] = a.quantity || 1; });
    }
    if (!assignedPersonIds.includes(personId)) {
      quantities[String(personId)] = 1;
    } else {
      delete quantities[String(personId)];
      if (expandedPersonId === personId) {
        setExpandedPersonId(null);
        setTreatState(null);
        setSplitState(null);
      }
    }
    
    updateAssignments.mutate({
      itemId: item.id,
      receiptId,
      personIds: newIds,
      quantities,
    });
  };

  const handleTreatConfirm = async () => {
    if (!treatState || treatState.recipients.length === 0) return;
    const { personId, qty, recipients } = treatState;
    const treatRecords: { recipientPersonId: number; payerPersonId: number; quantity: number }[] = [];
    if (recipients.length <= qty) {
      const perPerson = Math.floor(qty / recipients.length);
      let remainder = qty - perPerson * recipients.length;
      recipients.forEach(rid => {
        const give = perPerson + (remainder > 0 ? 1 : 0);
        if (remainder > 0) remainder--;
        treatRecords.push({ recipientPersonId: personId, payerPersonId: rid, quantity: give });
      });
    } else {
      recipients.forEach(rid => {
        treatRecords.push({ recipientPersonId: personId, payerPersonId: rid, quantity: 1 });
      });
    }
    const token = getHostToken(receiptId);
    if (!token) {
      toast({ title: "Could not save treat info (not host)", variant: "destructive" });
      setTreatState(null);
      return;
    }
    try {
      let allTreats: { recipientPersonId: number; payerPersonId: number; quantity: number }[];
      if (treatState.isEditing) {
        const otherTreats = treats.filter(t => t.recipientPersonId !== personId).map(t => ({
          recipientPersonId: t.recipientPersonId,
          payerPersonId: t.payerPersonId,
          quantity: t.quantity,
        }));
        allTreats = [...otherTreats, ...treatRecords];
      } else {
        const existingTreats = treats.map(t => ({
          recipientPersonId: t.recipientPersonId,
          payerPersonId: t.payerPersonId,
          quantity: t.quantity,
        }));
        const mergedMap = new Map<string, { recipientPersonId: number; payerPersonId: number; quantity: number }>();
        for (const t of existingTreats) {
          const key = `${t.recipientPersonId}-${t.payerPersonId}`;
          const existing = mergedMap.get(key);
          mergedMap.set(key, { ...t, quantity: (existing?.quantity || 0) + t.quantity });
        }
        for (const t of treatRecords) {
          const key = `${t.recipientPersonId}-${t.payerPersonId}`;
          const existing = mergedMap.get(key);
          mergedMap.set(key, { ...t, quantity: (existing?.quantity || 0) + t.quantity });
        }
        allTreats = Array.from(mergedMap.values());
      }
      const treatsUrl = buildUrl(api.treats.set.path, { itemId: item.id });
      const treatsRes = await fetch(treatsUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-host-token": token },
        body: JSON.stringify({ treats: allTreats }),
      });
      if (!treatsRes.ok) {
        toast({ title: "Could not save treat info", variant: "destructive" });
      } else {
        toast({ title: treatState.isEditing ? "Treat updated" : `🎁 ${qty} item${qty > 1 ? 's' : ''} treated` });
      }
      queryClient.invalidateQueries({ queryKey: [api.receipts.get.path, receiptId] });
    } catch {
      toast({ title: "Could not complete treat", variant: "destructive" });
    }
    setTreatState(null);
  };

  const handleSplitConfirm = () => {
    if (!splitState || splitState.recipients.length === 0) return;
    const { personId, qty, recipients, mode, customQtys } = splitState;
    const quantities: Record<string, number> = {};
    assignments.forEach(a => { quantities[String(a.personId)] = a.quantity || 1; });
    const srcQty = quantities[String(personId)] || 1;
    if (qty >= srcQty) return;

    if (mode === "custom") {
      const customSum = recipients.reduce((s, rid) => s + (customQtys[rid] || 1), 0);
      if (customSum !== qty) {
        toast({ title: `Custom quantities must add up to ${qty}`, variant: "destructive" });
        return;
      }
    }

    if (mode === "even" && recipients.length > qty) {
      toast({ title: `Select at most ${qty} recipient${qty > 1 ? 's' : ''} for even split`, variant: "destructive" });
      return;
    }

    quantities[String(personId)] = srcQty - qty;
    const newIds = [...assignedPersonIds];

    if (mode === "even") {
      const perPerson = Math.floor(qty / recipients.length);
      let remainder = qty - perPerson * recipients.length;
      recipients.forEach(rid => {
        const give = perPerson + (remainder > 0 ? 1 : 0);
        if (remainder > 0) remainder--;
        if (!newIds.includes(rid)) newIds.push(rid);
        quantities[String(rid)] = (quantities[String(rid)] || 0) + give;
      });
    } else {
      recipients.forEach(rid => {
        const give = customQtys[rid] || 1;
        if (!newIds.includes(rid)) newIds.push(rid);
        quantities[String(rid)] = (quantities[String(rid)] || 0) + give;
      });
    }

    updateAssignments.mutate({
      itemId: item.id,
      receiptId,
      personIds: newIds,
      quantities,
    });
    setSplitState(null);
    toast({ title: `Split ${qty} item${qty > 1 ? 's' : ''} to ${recipients.length} ${recipients.length === 1 ? 'person' : 'people'}` });
  };

  const handleRemoveTreats = async () => {
    const token = getHostToken(receiptId);
    if (!token) return;
    try {
      const treatsUrl = buildUrl(api.treats.set.path, { itemId: item.id });
      await fetch(treatsUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-host-token": token },
        body: JSON.stringify({ treats: [] }),
      });
      queryClient.invalidateQueries({ queryKey: [api.receipts.get.path, receiptId] });
      toast({ title: "Treat removed" });
    } catch {
      toast({ title: "Could not remove treat", variant: "destructive" });
    }
  };

  return (
    <motion.div 
      layout 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9 }}
      className="bg-white rounded-xl border border-[#F1F5F9] overflow-hidden"
      data-testid={`item-card-${item.id}`}
    >
      <button 
        type="button"
        aria-expanded={expanded}
        className="w-full px-3 py-[5px] flex items-center justify-between cursor-pointer active:bg-gray-50/50 text-left"
        onClick={() => onToggle()}
      >
        <div className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center text-lg shrink-0">
          {getFoodAvatar(item.name)}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3
              className="font-semibold text-slate-800 text-[14px] leading-tight"
              data-testid={`text-item-name-${item.id}`}
            >
              {item.name}
            </h3>
            {assignedPeople.length === 0 && (
               <Badge variant="outline" className="text-[10px] h-5 px-1.5 text-amber-600 border-amber-200 bg-amber-50">
                 Unassigned
               </Badge>
            )}
          </div>
          {assignedPeople.length > 0 && (
            <span
              className="text-[12px] font-medium mt-0 block text-[#64748B] truncate"
              data-testid={`text-item-people-${item.id}`}
            >
              {assignedPeople.map(p => p.name).join(", ")}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 shrink-0 ml-3">
          <span
            className={cn("block text-[15px] font-bold", item.price < 0 ? "text-red-500" : "text-slate-800")}
            data-testid={`text-item-price-${item.id}`}
          >
            {item.price < 0 ? `-$${(Math.abs(item.price) / 100).toFixed(2)}` : `$${(item.price / 100).toFixed(2)}`}
          </span>
          <ChevronDown className={cn("w-4 h-4 text-gray-300 transition-transform", expanded && "rotate-180")} />
        </div>
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div 
            initial={{ height: 0 }} 
            animate={{ height: "auto" }} 
            exit={{ height: 0 }}
            className="overflow-hidden"
          >
            <div className="border-t border-[var(--border-light)]">
              {assignedPersonIds.length > 0 && sharePrice !== item.price && (
                <div className="px-5 pt-3 pb-0">
                  <p className="text-[11px] text-gray-400" data-testid={`text-split-info-${item.id}`}>
                    {totalQuantities > assignedPersonIds.length
                      ? `$${(sharePrice / 100).toFixed(2)} / unit · ${totalQuantities} units`
                      : `$${(sharePrice / 100).toFixed(2)} each`}
                  </p>
                </div>
              )}

              {(() => {
                const isGlobalEvenSplit = assignedPersonIds.length === people.length
                  && assignments.length > 0
                  && assignments.every(a => (a.quantity || 1) === 1);
                return isHost && people.length > 1 && (
                <div className="px-3 pt-2 pb-1">
                  <button
                    type="button"
                    className={cn(
                      "w-full flex items-center justify-between rounded-md px-2.5 py-1.5 transition-colors",
                      isGlobalEvenSplit
                        ? "bg-[var(--bg-subtle)] border border-[var(--green-border)]"
                        : "bg-slate-50/70 border border-slate-100/80"
                    )}
                    onClick={() => {
                      if (isGlobalEvenSplit) {
                        updateAssignments.mutate({ itemId: item.id, receiptId, personIds: [] });
                      } else {
                        const quantities: Record<string, number> = {};
                        people.forEach(p => { quantities[String(p.id)] = 1; });
                        updateAssignments.mutate({ itemId: item.id, receiptId, personIds: people.map(p => p.id), quantities });
                      }
                    }}
                    data-testid={`toggle-split-everyone-${item.id}`}
                  >
                    <span className={cn(
                      "text-[12px] font-medium",
                      isGlobalEvenSplit ? "text-[#15803D]" : "text-slate-400"
                    )}>
                      Split evenly
                    </span>
                    <div className={cn(
                      "w-8 h-[18px] rounded-full relative transition-colors duration-200",
                      isGlobalEvenSplit ? "bg-[var(--green-secondary)]" : "bg-slate-200"
                    )}>
                      <div className={cn(
                        "absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white shadow-sm transition-transform duration-200",
                        isGlobalEvenSplit ? "translate-x-[16px]" : "translate-x-[2px]"
                      )} />
                    </div>
                  </button>
                </div>
                );
              })()}
              
              <div className="px-3 py-1">
                {people.map((person, idx) => {
                    const isAssigned = assignedPersonIds.includes(person.id);
                    const personAssignment = assignments.find(a => a.personId === person.id);
                    const personQty = personAssignment?.quantity || 1;
                    let treatGivenCost = 0;
                    let treatReceivedCost = 0;
                    const payerTreatsForItem = treats.filter(t => t.payerPersonId === person.id);
                    payerTreatsForItem.forEach(t => {
                      const coPayerCount = treats.filter(ct => ct.recipientPersonId === t.recipientPersonId).length;
                      const totalTreatedQty = treats.filter(ct => ct.recipientPersonId === t.recipientPersonId).reduce((s, ct) => s + (ct.quantity || 0), 0);
                      const recipientAssignment = assignments.find(a => a.personId === t.recipientPersonId);
                      const recipientQty = recipientAssignment?.quantity || 0;
                      const treatedUnits = Math.min(totalTreatedQty, recipientQty);
                      treatGivenCost += (sharePrice * treatedUnits) / coPayerCount;
                    });
                    const recipientTreatsForItem = treats.filter(t => t.recipientPersonId === person.id);
                    if (recipientTreatsForItem.length > 0) {
                      const totalTreatedQty = recipientTreatsForItem.reduce((s, t) => s + (t.quantity || 0), 0);
                      const treatedUnits = Math.min(totalTreatedQty, personQty);
                      treatReceivedCost = sharePrice * treatedUnits;
                    }
                    const personTotal = isAssigned
                      ? Math.max(0, sharePrice * personQty - treatReceivedCost + treatGivenCost)
                      : (treatGivenCost > 0 ? treatGivenCost : 0);
                    const canEdit = isHost || person.id === myPersonId;
                    const isRowExpanded = isAssigned && expandedPersonId === person.id;
                    
                    return (
                      <div key={person.id}>
                        <div 
                          role="button"
                          aria-label={isAssigned ? `${person.name}, tap to edit` : `Assign ${person.name}`}
                          aria-expanded={isAssigned ? isRowExpanded : undefined}
                          aria-disabled={!canEdit}
                          tabIndex={canEdit ? 0 : -1}
                          className={cn(
                            "flex items-center gap-3 py-3 transition-all duration-200",
                            canEdit ? "cursor-pointer" : "cursor-default",
                          )}
                          data-testid={`assign-${item.id}-${person.id}`}
                          onClick={() => {
                            if (!canEdit) return;
                            if (isAssigned) {
                              if (isRowExpanded) {
                                setExpandedPersonId(null);
                                setTreatState(null);
                                setSplitState(null);
                              } else {
                                setExpandedPersonId(person.id);
                                setTreatState(null);
                                setSplitState(null);
                              }
                            } else {
                              handleTogglePerson(person.id);
                            }
                          }}
                          onKeyDown={(e) => {
                            if (canEdit && (e.key === " " || e.key === "Enter")) {
                              e.preventDefault();
                              if (isAssigned) {
                                if (isRowExpanded) {
                                  setExpandedPersonId(null);
                                  setTreatState(null);
                                  setSplitState(null);
                                } else {
                                  setExpandedPersonId(person.id);
                                  setTreatState(null);
                                  setSplitState(null);
                                }
                              } else {
                                handleTogglePerson(person.id);
                              }
                            }
                          }}
                        >
                          {isAssigned ? (
                            <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 bg-primary/10">
                              <CheckCircle2 className="w-5 h-5 text-primary" />
                            </div>
                          ) : (
                            <div className={cn("w-7 h-7 rounded-full border-2 shrink-0", canEdit ? "border-gray-200" : "border-gray-100")} />
                          )}
                          <div className="min-w-0 flex-1">
                            {(() => {
                              const personTreats = treats.filter(t => t.recipientPersonId === person.id);
                              const isTreated = personTreats.length > 0;
                              const nameColor = isAssigned ? "text-black" : isTreated ? "text-slate-600" : "text-gray-400";
                              return (
                                <>
                                  <span className={cn("text-[15px] font-semibold block truncate", nameColor)}>
                                    {person.name}
                                  </span>
                                  {isAssigned && personQty > 1 && (
                                    <span className="text-[12px] text-gray-400 block" data-testid={`text-person-qty-label-${item.id}-${person.id}`}>
                                      {personQty} items
                                    </span>
                                  )}
                                  {isTreated && (() => {
                                    const payerNames = personTreats.map(t => {
                                      const payer = people.find(p => p.id === t.payerPersonId);
                                      return payer?.name?.split(' ')[0] || "Someone";
                                    });
                                    const formatted = payerNames.length === 1
                                      ? payerNames[0]
                                      : payerNames.length === 2
                                        ? `${payerNames[0]} & ${payerNames[1]}`
                                        : `${payerNames.slice(0, -1).join(", ")} & ${payerNames[payerNames.length - 1]}`;
                                    return (
                                      <motion.span
                                        initial={{ opacity: 0, y: 3 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ duration: 0.18 }}
                                        className="text-[11px] text-gray-500 block mt-1 truncate"
                                        data-testid={`text-treated-by-${item.id}-${person.id}`}
                                      >
                                        🎁 Treated by {formatted}
                                      </motion.span>
                                    );
                                  })()}
                                  {treatGivenCost > 0 && (() => {
                                    const payerTreats = treats.filter(t => t.payerPersonId === person.id);
                                    const recipientNames = payerTreats.map(t => {
                                      const recipient = people.find(p => p.id === t.recipientPersonId);
                                      return recipient?.name?.split(' ')[0] || "Someone";
                                    });
                                    const unique = [...new Set(recipientNames)];
                                    const formatted = unique.length === 1
                                      ? unique[0]
                                      : unique.length === 2
                                        ? `${unique[0]} & ${unique[1]}`
                                        : `${unique.slice(0, -1).join(", ")} & ${unique[unique.length - 1]}`;
                                    return (
                                      <motion.span
                                        initial={{ opacity: 0, y: 3 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ duration: 0.18 }}
                                        className="text-[11px] text-gray-500 block mt-1 truncate"
                                        data-testid={`text-treating-${item.id}-${person.id}`}
                                      >
                                        🎁 Treating {formatted}
                                      </motion.span>
                                    );
                                  })()}
                                </>
                              );
                            })()}
                          </div>
                          {(isAssigned || personTotal > 0) && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-[15px] font-semibold tabular-nums text-slate-700" data-testid={`text-person-amount-${item.id}-${person.id}`}>
                                ${(personTotal / 100).toFixed(2)}
                              </span>
                              {isAssigned && <ChevronDown className={cn("w-3.5 h-3.5 text-gray-300 transition-transform", isRowExpanded && "rotate-180")} />}
                            </div>
                          )}
                        </div>
                        {isRowExpanded && (
                          <div className="ml-10 mb-2 space-y-2" data-testid={`person-controls-${item.id}-${person.id}`}>
                            {canEdit && (
                              <div className="space-y-2">
                                <div className="flex items-center gap-3">
                                  <span className="text-xs text-gray-500">Qty</span>
                                  <div className="flex items-center bg-gray-50 border border-gray-200 rounded-full px-0.5 py-0.5" onClick={(e) => e.stopPropagation()}>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (personQty <= 1) {
                                          handleTogglePerson(person.id);
                                          setExpandedPersonId(null);
                                        } else {
                                          const quantities: Record<string, number> = {};
                                          assignments.forEach(a => { quantities[String(a.personId)] = a.quantity || 1; });
                                          quantities[String(person.id)] = personQty - 1;
                                          updateAssignments.mutate({ itemId: item.id, receiptId, personIds: assignedPersonIds, quantities });
                                        }
                                      }}
                                      className="w-8 h-8 rounded-full hover:bg-gray-100 active:scale-95 flex items-center justify-center text-gray-500 text-base font-medium transition-all"
                                      data-testid={`button-qty-minus-${item.id}-${person.id}`}
                                    >
                                      −
                                    </button>
                                    <span className="w-7 text-center text-sm font-semibold text-gray-900" data-testid={`text-qty-${item.id}-${person.id}`}>
                                      {personQty}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const quantities: Record<string, number> = {};
                                        assignments.forEach(a => { quantities[String(a.personId)] = a.quantity || 1; });
                                        quantities[String(person.id)] = personQty + 1;
                                        updateAssignments.mutate({ itemId: item.id, receiptId, personIds: assignedPersonIds, quantities });
                                      }}
                                      className="w-8 h-8 rounded-full hover:bg-gray-100 active:scale-95 flex items-center justify-center text-gray-500 text-base font-medium transition-all"
                                      data-testid={`button-qty-plus-${item.id}-${person.id}`}
                                    >
                                      +
                                    </button>
                                  </div>
                                  {isHost && (() => {
                                    const hasTreatsForPerson = treats.some(t => t.recipientPersonId === person.id || t.payerPersonId === person.id);
                                    if (hasTreatsForPerson) {
                                      const existingPayers = treats.filter(t => t.recipientPersonId === person.id).map(t => t.payerPersonId);
                                      const existingQty = treats.filter(t => t.recipientPersonId === person.id).reduce((s, t) => s + (t.quantity || 0), 0);
                                      return (
                                        <button
                                          type="button"
                                          onClick={(e) => { e.stopPropagation(); setTreatState({ personId: person.id, qty: existingQty || 1, recipients: existingPayers, isEditing: true }); }}
                                          className="ml-auto h-9 px-3 rounded-lg text-[12px] font-medium text-amber-600 bg-amber-50 border border-amber-200 hover:bg-amber-100 active:scale-[0.97] transition-all"
                                          data-testid={`button-edit-treat-${item.id}-${person.id}`}
                                        >
                                          Edit Treat
                                        </button>
                                      );
                                    }
                                    return (
                                      <button
                                        type="button"
                                        onClick={(e) => { e.stopPropagation(); setTreatState({ personId: person.id, qty: 1, recipients: [] }); }}
                                        className="ml-auto h-9 px-3 rounded-lg text-[12px] font-medium text-amber-600 bg-amber-50 border border-amber-200 hover:bg-amber-100 active:scale-[0.97] transition-all"
                                        data-testid={`button-treat-${item.id}-${person.id}`}
                                      >
                                        🎁 Treat
                                      </button>
                                    );
                                  })()}
                                </div>
                                {isHost && personQty > 1 && !treats.some(t => t.recipientPersonId === person.id || t.payerPersonId === person.id) && (
                                  <div className="flex justify-end">
                                    <button
                                      type="button"
                                      onClick={(e) => { e.stopPropagation(); setSplitState({ personId: person.id, qty: 1, recipients: [], mode: "even", customQtys: {} }); }}
                                      className="h-8 px-3 rounded-lg text-[11px] font-medium text-blue-600 bg-blue-50 border border-blue-200 hover:bg-blue-100 active:scale-[0.97] transition-all"
                                      data-testid={`button-split-${item.id}-${person.id}`}
                                    >
                                      Split to others
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                            {splitState && splitState.personId === person.id && (
                              <div className="mt-2 p-3 bg-blue-50 border border-blue-200 rounded-lg space-y-3" onClick={(e) => e.stopPropagation()} data-testid={`split-panel-${item.id}-${person.id}`}>
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-medium text-blue-700">Split items from {person.name?.split(' ')[0]}</span>
                                  <button type="button" onClick={() => setSplitState(null)} className="text-blue-400 hover:text-blue-600 text-xs" data-testid={`button-split-cancel-${item.id}-${person.id}`}>Cancel</button>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="text-xs text-gray-500">Qty to split</span>
                                  <div className="flex items-center bg-white border border-blue-200 rounded-full px-0.5 py-0.5">
                                    <button type="button" disabled={splitState.qty <= 1} onClick={() => setSplitState(s => s ? { ...s, qty: Math.max(1, s.qty - 1) } : s)} className="w-6 h-6 rounded-full hover:bg-blue-50 active:scale-95 disabled:opacity-30 flex items-center justify-center text-blue-500 text-sm font-medium" data-testid={`button-split-qty-minus-${item.id}-${person.id}`}>−</button>
                                    <span className="w-6 text-center text-sm font-semibold text-blue-900" data-testid={`text-split-qty-${item.id}-${person.id}`}>{splitState.qty}</span>
                                    <button type="button" disabled={splitState.qty >= personQty - 1} onClick={() => setSplitState(s => s ? { ...s, qty: Math.min(personQty - 1, s.qty + 1) } : s)} className="w-6 h-6 rounded-full hover:bg-blue-50 active:scale-95 disabled:opacity-30 flex items-center justify-center text-blue-500 text-sm font-medium" data-testid={`button-split-qty-plus-${item.id}-${person.id}`}>+</button>
                                  </div>
                                  <span className="text-[10px] text-gray-400">of {personQty}</span>
                                </div>
                                <div>
                                  <span className="text-xs text-gray-500 block mb-1.5">Split to</span>
                                  <div className="flex flex-wrap gap-1.5">
                                    {people.filter(p => p.id !== person.id).map(p => {
                                      const selected = splitState.recipients.includes(p.id);
                                      return (
                                        <button
                                          key={p.id}
                                          type="button"
                                          onClick={() => setSplitState(s => {
                                            if (!s) return s;
                                            const newR = selected ? s.recipients.filter(r => r !== p.id) : [...s.recipients, p.id];
                                            const newCustom = { ...s.customQtys };
                                            if (!selected) newCustom[p.id] = 1;
                                            else delete newCustom[p.id];
                                            return { ...s, recipients: newR, customQtys: newCustom };
                                          })}
                                          className={cn("px-2 py-1 rounded-full text-[11px] font-medium border transition-all", selected ? "bg-blue-100 border-blue-300 text-blue-700" : "bg-white border-gray-200 text-gray-500 hover:border-blue-200")}
                                          data-testid={`button-split-recipient-${item.id}-${person.id}-${p.id}`}
                                        >
                                          {p.name?.split(' ')[0]}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                                {splitState.recipients.length > 1 && (
                                  <div className="flex gap-2">
                                    <button type="button" onClick={() => setSplitState(s => s ? { ...s, mode: "even" } : s)} className={cn("px-2 py-0.5 rounded text-[10px] font-medium border transition-all", splitState.mode === "even" ? "bg-blue-100 border-blue-300 text-blue-700" : "bg-white border-gray-200 text-gray-400")} data-testid={`button-split-mode-even-${item.id}-${person.id}`}>Even</button>
                                    <button type="button" onClick={() => setSplitState(s => s ? { ...s, mode: "custom" } : s)} className={cn("px-2 py-0.5 rounded text-[10px] font-medium border transition-all", splitState.mode === "custom" ? "bg-blue-100 border-blue-300 text-blue-700" : "bg-white border-gray-200 text-gray-400")} data-testid={`button-split-mode-custom-${item.id}-${person.id}`}>Custom</button>
                                  </div>
                                )}
                                {splitState.mode === "custom" && splitState.recipients.length > 0 && (
                                  <div className="space-y-1.5">
                                    {splitState.recipients.map(rid => {
                                      const rp = people.find(p => p.id === rid);
                                      const cq = splitState.customQtys[rid] || 1;
                                      return (
                                        <div key={rid} className="flex items-center gap-2">
                                          <span className="text-[11px] text-gray-600 w-16 truncate">{rp?.name?.split(' ')[0]}</span>
                                          <div className="flex items-center bg-white border border-blue-200 rounded-full px-0.5 py-0.5">
                                            <button type="button" disabled={cq <= 1} onClick={() => setSplitState(s => s ? { ...s, customQtys: { ...s.customQtys, [rid]: Math.max(1, cq - 1) } } : s)} className="w-5 h-5 rounded-full hover:bg-blue-50 disabled:opacity-30 flex items-center justify-center text-blue-500 text-[10px]">−</button>
                                            <span className="w-5 text-center text-[11px] font-semibold text-blue-900">{cq}</span>
                                            <button type="button" onClick={() => setSplitState(s => s ? { ...s, customQtys: { ...s.customQtys, [rid]: cq + 1 } } : s)} className="w-5 h-5 rounded-full hover:bg-blue-50 flex items-center justify-center text-blue-500 text-[10px]">+</button>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                                <button
                                  type="button"
                                  disabled={splitState.recipients.length === 0}
                                  onClick={handleSplitConfirm}
                                  className="w-full py-1.5 rounded-lg text-[12px] font-medium text-white bg-blue-500 hover:bg-blue-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                                  data-testid={`button-split-confirm-${item.id}-${person.id}`}
                                >
                                  Confirm Split
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                        {idx < people.length - 1 && <div className="border-b border-gray-50 ml-10" />}
                      </div>
                    );
                  })}
                {people.length === 0 && (
                  <p className="text-xs text-gray-400 italic py-3">Add people in the "People" tab first.</p>
                )}
              </div>
              {assignedPeople.length > 0 && (
                <div className="px-4 pb-2 pt-0.5" data-testid={`text-assignment-summary-${item.id}`}>
                  <p className="text-[11px] text-gray-400">
                    {assignments.filter(a => assignedPersonIds.includes(a.personId)).map((a, i, arr) => {
                      const name = people.find(p => p.id === a.personId)?.name || '';
                      const qty = a.quantity || 1;
                      const part = i === 0 ? `${qty} item${qty > 1 ? 's' : ''} assigned to ${name}` : `${qty} to ${name}`;
                      return i < arr.length - 1 ? part + ' · ' : part;
                    }).join('')}
                  </p>
                </div>
              )}

              {isHost && (
                <div className="border-t border-gray-100 px-3 py-2.5 flex justify-center gap-8">
                  <button
                    className="flex items-center gap-1.5 text-[13px] text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-lg px-3 py-1.5 transition-all"
                    onClick={async (e) => {
                      e.stopPropagation();
                      const newName = window.prompt("Edit item name", item.name);
                      if (newName === null) return;
                      const trimmed = newName.trim();
                      if (!trimmed) return;
                      const newPriceStr = await numericPrompt("Edit price ($)", (item.price / 100).toFixed(2));
                      if (newPriceStr === null) return;
                      const newPrice = Math.round(parseFloat(newPriceStr) * 100);
                      if (isNaN(newPrice)) return;
                      updateItem.mutate({ id: item.id, receiptId, name: trimmed, price: newPrice });
                    }}
                    data-testid={`button-edit-item-${item.id}`}
                  >
                    <span className="text-sm">✏️</span>
                    Edit
                  </button>
                  <button
                    className="flex items-center gap-1.5 text-[13px] text-red-400 hover:text-red-500 hover:bg-red-50 rounded-lg px-3 py-1.5 transition-all"
                    onClick={(e) => {
                      e.stopPropagation();
                      const timer = setTimeout(() => {
                        deleteItem.mutate({ id: item.id, receiptId });
                      }, 3000);
                      deleteTimerRef.current = timer;
                      toast({
                        title: `"${item.name}" will be deleted`,
                        action: (
                          <ToastAction altText="Undo" onClick={() => {
                            if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current);
                            deleteTimerRef.current = null;
                          }}>
                            Undo
                          </ToastAction>
                        ),
                      });
                    }}
                    data-testid={`button-delete-item-${item.id}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {numericPromptDialog}

      {createPortal(
        <AnimatePresence>
          {treatState && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-end justify-center"
              onClick={() => setTreatState(null)}
              data-testid={`treat-overlay-${item.id}`}
            >
              <div className="absolute inset-0 bg-black/40" />
              <motion.div
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{ type: "spring", damping: 25, stiffness: 300 }}
                className="relative w-full max-w-lg bg-white rounded-t-2xl shadow-xl p-5 pb-24"
                onClick={(e) => e.stopPropagation()}
                data-testid={`treat-sheet-${item.id}`}
              >
                <div className="w-10 h-1 rounded-full bg-gray-200 mx-auto mb-4" />
                {(() => {
                  const recipientPerson = people.find(p => p.id === treatState.personId);
                  const recipientAssignment = assignments.find(a => a.personId === treatState.personId);
                  const recipientQty = recipientAssignment?.quantity || 1;
                  const recipientName = recipientPerson?.name || '';
                  const selectedNames = treatState.recipients.map(rid => people.find(p => p.id === rid)?.name).filter(Boolean);
                  const payerLabel = selectedNames.length === 1
                    ? selectedNames[0]
                    : selectedNames.length === 2
                      ? `${selectedNames[0]} & ${selectedNames[1]}`
                      : selectedNames.slice(0, -1).join(', ') + ' & ' + selectedNames[selectedNames.length - 1];
                  return (
                    <>
                      <h3 className="text-[15px] font-semibold text-gray-800 mb-1">
                        {treatState.isEditing ? `Edit Treat for ${recipientName}` : `🎁 Treat ${recipientName}`}
                      </h3>
                      <p className="text-[13px] text-gray-400 mb-4">{item.name}</p>

                      {recipientQty > 1 && (
                        <div className="flex items-center gap-3 mb-4">
                          <span className="text-[13px] text-gray-600">How many?</span>
                          <div className="flex items-center bg-gray-50 border border-gray-200 rounded-full px-1 py-0.5">
                            <button
                              type="button"
                              disabled={treatState.qty <= 1}
                              onClick={() => setTreatState({ ...treatState, qty: treatState.qty - 1 })}
                              className="w-7 h-7 rounded-full hover:bg-gray-100 active:scale-95 disabled:opacity-30 flex items-center justify-center text-gray-500 text-sm font-medium"
                              data-testid={`treat-qty-minus-${item.id}`}
                            >
                              −
                            </button>
                            <span className="w-7 text-center text-sm font-semibold text-gray-800" data-testid={`treat-qty-val-${item.id}`}>{treatState.qty}</span>
                            <button
                              type="button"
                              disabled={treatState.qty >= recipientQty}
                              onClick={() => setTreatState({ ...treatState, qty: treatState.qty + 1 })}
                              className="w-7 h-7 rounded-full hover:bg-gray-100 active:scale-95 disabled:opacity-30 flex items-center justify-center text-gray-500 text-sm font-medium"
                              data-testid={`treat-qty-plus-${item.id}`}
                            >
                              +
                            </button>
                          </div>
                          <span className="text-[11px] text-gray-400">of {recipientQty}</span>
                        </div>
                      )}

                      <div className="mb-4">
                        <span className="text-[13px] text-gray-600 block mb-2">Who's treating?</span>
                        <div className="flex flex-wrap gap-2">
                          {people.filter(p => p.id !== treatState.personId).map(p => {
                            const selected = treatState.recipients.includes(p.id);
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => {
                                  const newR = selected
                                    ? treatState.recipients.filter(r => r !== p.id)
                                    : [...treatState.recipients, p.id];
                                  setTreatState({ ...treatState, recipients: newR });
                                }}
                                className={cn(
                                  "px-3 py-1.5 rounded-full text-[13px] font-medium transition-all",
                                  selected
                                    ? "bg-amber-500 text-white shadow-sm"
                                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                                )}
                                data-testid={`treat-recipient-${item.id}-${p.id}`}
                              >
                                {p.name}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {treatState.recipients.length > 0 && (
                        <p className="text-[13px] text-amber-600 mb-4" data-testid={`treat-summary-${item.id}`}>
                          {payerLabel} {treatState.recipients.length === 1 ? 'is' : 'are'} treating {recipientName}
                        </p>
                      )}

                      <button
                        type="button"
                        disabled={treatState.recipients.length === 0}
                        onClick={handleTreatConfirm}
                        className={cn(
                          "w-full py-3 rounded-xl text-[15px] font-semibold transition-all",
                          treatState.recipients.length > 0
                            ? "bg-[var(--green-primary)] text-white hover:opacity-90 active:scale-[0.98]"
                            : "bg-gray-200 text-gray-400 cursor-not-allowed"
                        )}
                        data-testid={`treat-confirm-${item.id}`}
                      >
                        {treatState.isEditing ? "Save Changes" : "🎁 Treat"}
                      </button>
                      {treatState.isEditing && (
                        <button
                          type="button"
                          onClick={() => { handleRemoveTreats(); setTreatState(null); }}
                          className="w-full py-3 mt-2 rounded-xl text-[15px] font-semibold text-red-500 bg-red-50 border border-red-100 hover:bg-red-100 transition-all active:scale-[0.98]"
                          data-testid={`treat-remove-${item.id}`}
                        >
                          Remove Treat
                        </button>
                      )}
                    </>
                  );
                })()}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </motion.div>
  );
}

function PersonCard({ person, receiptId }: { person: Person; receiptId: number }) {
  const deletePerson = useDeletePerson();
  const { toast } = useToast();
  const deleteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  
  return (
    <div className="bg-white p-2.5 rounded-xl shadow-sm border border-slate-100 flex flex-col justify-between group relative overflow-hidden" data-testid={`person-card-${person.id}`}>
      <div className="flex items-center gap-2">
        <Avatar className="h-8 w-8 border-2 border-white shadow-sm bg-gradient-to-br from-indigo-100 to-purple-100">
          <AvatarFallback className="text-indigo-600 font-semibold text-sm">
            {person.name.charAt(0).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <h3 className="font-semibold text-slate-900 text-[14px] leading-tight">{person.name}</h3>
      </div>
      
      <Button 
        variant="ghost" 
        size="icon"
        className="absolute top-2 right-2 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity text-slate-400 hover:text-red-500"
        onClick={() => {
          const timer = setTimeout(() => {
            deletePerson.mutate({ id: person.id, receiptId });
          }, 3000);
          deleteTimerRef.current = timer;
          toast({
            title: `"${person.name}" will be removed`,
            action: (
              <ToastAction altText="Undo" onClick={() => {
                if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current);
                deleteTimerRef.current = null;
              }}>
                Undo
              </ToastAction>
            ),
          });
        }}
        data-testid={`button-delete-person-${person.id}`}
      >
        <Trash2 className="w-3 h-3" />
      </Button>
    </div>
  );
}

const TABLE_TIP_PRESETS = [
  { label: "0%", value: 0 },
  { label: "15%", value: 15 },
  { label: "18%", value: 18 },
  { label: "20%", value: 20 },
  { label: "25%", value: 25 },
];

function TableTipEditor({ receipt }: { receipt: any }) {
  const updateReceipt = useUpdateReceipt();
  const [tipMode, setTipMode] = useState<"percentage" | "fixed">(receipt.tableTipMode || "fixed");
  const [fixedAmount, setFixedAmount] = useState(
    receipt.tableTipMode === "fixed" ? ((receipt.tableTipAmount || 0) / 100).toFixed(2) : ""
  );
  const [customPct, setCustomPct] = useState("");
  const [showCustom, setShowCustom] = useState(
    receipt.tableTipMode === "percentage" && !TABLE_TIP_PRESETS.some(p => p.value === (receipt.tableTipAmount || 0))
  );

  const splitMethod: "even" | "proportional" = receipt.tableTipSplitMethod || "even";

  const handleSelectPreset = (value: number) => {
    setShowCustom(false);
    setCustomPct("");
    updateReceipt.mutate({ id: receipt.id, tableTipAmount: value, tableTipMode: "percentage" });
  };

  const handleCustomPctSubmit = () => {
    const parsed = parseInt(customPct);
    if (!isNaN(parsed) && parsed >= 0) {
      updateReceipt.mutate({ id: receipt.id, tableTipAmount: parsed, tableTipMode: "percentage" });
    }
  };

  const handleFixedSubmit = () => {
    const cents = Math.round(parseFloat(fixedAmount || "0") * 100);
    updateReceipt.mutate({ id: receipt.id, tableTipAmount: cents, tableTipMode: "fixed" });
  };

  const handleModeSwitch = (mode: "percentage" | "fixed") => {
    setTipMode(mode);
    if (mode === "percentage") {
      setShowCustom(false);
      setCustomPct("");
    }
    setFixedAmount("");
    updateReceipt.mutate({ id: receipt.id, tableTipAmount: 0, tableTipMode: mode });
  };

  const handleSplitMethodChange = (method: "even" | "proportional") => {
    updateReceipt.mutate({ id: receipt.id, tableTipSplitMethod: method });
  };

  const isPresetSelected = (value: number) =>
    tipMode === "percentage" && !showCustom && (receipt.tableTipAmount || 0) === value;

  const allItemsSum = receipt.items.reduce((s: number, i: Item) => s + i.price, 0);
  const currentTipTotal = receipt.tableTipMode === "fixed"
    ? (receipt.tableTipAmount || 0)
    : allItemsSum * ((receipt.tableTipAmount || 0) / 100);

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-3" data-testid="table-tip-editor">
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-slate-500" />
          <span className="text-xs font-bold uppercase tracking-wider text-slate-600">{(receipt.autoGratuity || 0) > 0 ? "Extra Tip (shared)" : "Tip (shared)"}</span>
        </div>
        <div className="flex items-center gap-2">
          {currentTipTotal > 0 && (
            <span className="text-xs font-bold text-slate-700" data-testid="text-table-tip-total">${(currentTipTotal / 100).toFixed(2)}</span>
          )}
          <div className="flex bg-white rounded-lg p-0.5 border border-slate-200" data-testid="toggle-table-tip-mode">
            <button
              type="button"
              onClick={() => handleModeSwitch("percentage")}
              className={cn(
                "flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-semibold transition-all duration-200",
                tipMode === "percentage"
                  ? "bg-primary text-white shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              )}
              data-testid="button-table-tip-mode-percentage"
            >
              %
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch("fixed")}
              className={cn(
                "flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-semibold transition-all duration-200",
                tipMode === "fixed"
                  ? "bg-primary text-white shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              )}
              data-testid="button-table-tip-mode-fixed"
            >
              $
            </button>
          </div>
        </div>
      </div>

      {tipMode === "percentage" ? (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {TABLE_TIP_PRESETS.map((preset) => (
              <button
                key={preset.value}
                type="button"
                onClick={() => handleSelectPreset(preset.value)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border",
                  isPresetSelected(preset.value)
                    ? "bg-primary text-white border-primary shadow-sm"
                    : "bg-white text-slate-600 border-slate-200 hover:border-primary/40"
                )}
                data-testid={`button-table-tip-${preset.value}`}
              >
                {preset.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => { setShowCustom(true); setCustomPct(String(receipt.tableTipAmount || "")); }}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border",
                showCustom
                  ? "bg-primary text-white border-primary shadow-sm"
                  : "bg-white text-slate-600 border-slate-200 hover:border-primary/40"
              )}
              data-testid="button-table-tip-custom"
            >
              Custom
            </button>
          </div>
          {showCustom && (
            <div className="flex gap-2 items-center">
              <div className="relative flex-1">
                <Input
                  type="text"
                  inputMode="decimal"
                  value={customPct}
                  onChange={(e) => setCustomPct(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") handleCustomPctSubmit(); }}
                  placeholder="e.g. 22"
                  className="h-8 text-xs pr-6"
                  data-testid="input-table-tip-custom-pct"
                />
                <Percent className="absolute right-2 top-1/2 -translate-y-1/2 h-3 w-3 text-slate-400" />
              </div>
              <Button size="sm" className="h-8 w-8 p-0" onClick={handleCustomPctSubmit} data-testid="button-save-table-tip-custom">
                <Check className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="flex gap-2 items-center">
          <div className="relative flex-1">
            <DollarSign className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-slate-400" />
            <Input
              type="text"
              inputMode="decimal"
              value={fixedAmount}
              onChange={(e) => setFixedAmount(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") handleFixedSubmit(); }}
              placeholder="0.00"
              className="h-8 text-xs pl-6"
              data-testid="input-table-tip-fixed"
            />
          </div>
          <Button size="sm" className="h-8 w-8 p-0" onClick={handleFixedSubmit} data-testid="button-save-table-tip-fixed">
            <Check className="h-4 w-4" />
          </Button>
        </div>
      )}

      <div className="border-t border-slate-200 pt-2.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 block">How to split</span>
        <div className="flex gap-2" data-testid="toggle-table-tip-split-method">
          <button
            type="button"
            onClick={() => handleSplitMethodChange("even")}
            className={cn(
              "flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-all border text-center",
              splitMethod === "even"
                ? "bg-primary text-white border-primary shadow-sm"
                : "bg-white text-slate-600 border-slate-200 hover:border-primary/40"
            )}
            data-testid="button-split-even"
          >
            <div className="flex flex-col items-center gap-0.5">
              <span>Even Split</span>
              <span className={cn("text-[10px] font-normal", splitMethod === "even" ? "text-white/70" : "text-slate-400")}>Same amount each</span>
            </div>
          </button>
          <button
            type="button"
            onClick={() => handleSplitMethodChange("proportional")}
            className={cn(
              "flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-all border text-center",
              splitMethod === "proportional"
                ? "bg-primary text-white border-primary shadow-sm"
                : "bg-white text-slate-600 border-slate-200 hover:border-primary/40"
            )}
            data-testid="button-split-proportional"
          >
            <div className="flex flex-col items-center gap-0.5">
              <span>Proportional</span>
              <span className={cn("text-[10px] font-normal", splitMethod === "proportional" ? "text-white/70" : "text-slate-400")}>Based on each share</span>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}

const TIP_PRESETS = [
  { label: "0%", value: 0 },
  { label: "10%", value: 10 },
  { label: "15%", value: 15 },
  { label: "18%", value: 18 },
  { label: "20%", value: 20 },
];

function TipEditor({ person, receiptId, onClose, autoGratuityAmount = 0 }: { person: Person; receiptId: number; onClose?: () => void; autoGratuityAmount?: number }) {
  const updatePerson = useUpdatePerson();
  const [tipMode, setTipMode] = useState(person.tipMode || "percentage");
  const [customTip, setCustomTip] = useState("");
  const [showCustom, setShowCustom] = useState(
    person.tipMode === "percentage" && !TIP_PRESETS.some(p => p.value === person.tipPercentage)
  );
  const [fixedAmount, setFixedAmount] = useState(
    person.tipMode === "fixed" ? (person.tipFixedAmount / 100).toFixed(2) : ""
  );

  const handleSelectPreset = (value: number) => {
    setShowCustom(false);
    setCustomTip("");
    updatePerson.mutate({
      id: person.id,
      receiptId,
      tipPercentage: value,
      tipFixedAmount: 0,
      tipMode: "percentage",
    });
    onClose?.();
  };

  const handleCustomTipSubmit = () => {
    const parsed = parseInt(customTip);
    if (!isNaN(parsed) && parsed >= 0) {
      updatePerson.mutate({
        id: person.id,
        receiptId,
        tipPercentage: parsed,
        tipFixedAmount: 0,
        tipMode: "percentage",
      });
      onClose?.();
    }
  };

  const handleFixedSubmit = () => {
    const cents = Math.round(parseFloat(fixedAmount || "0") * 100);
    updatePerson.mutate({
      id: person.id,
      receiptId,
      tipPercentage: 0,
      tipFixedAmount: cents,
      tipMode: "fixed",
    });
    onClose?.();
  };

  const handleModeSwitch = (mode: "percentage" | "fixed") => {
    setTipMode(mode);
    if (mode === "percentage") {
      setShowCustom(false);
      setCustomTip("");
    }
  };

  const isPresetSelected = (value: number) =>
    tipMode === "percentage" && !showCustom && person.tipPercentage === value;

  return (
    <div className="space-y-3 pt-2">
      <div className="flex justify-between items-center">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-400">{autoGratuityAmount > 0 ? "Add Additional Tip" : "Set Your Tip"}</span>
        <div className="flex bg-slate-100 rounded-lg p-0.5" data-testid={`toggle-tip-mode-${person.id}`}>
          <button
            type="button"
            onClick={() => handleModeSwitch("percentage")}
            className={cn(
              "flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-semibold transition-all duration-200",
              tipMode === "percentage"
                ? "bg-white text-primary shadow-sm"
                : "text-slate-500 hover:text-slate-700"
            )}
            data-testid={`button-mode-percentage-${person.id}`}
          >
            %
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch("fixed")}
            className={cn(
              "flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-semibold transition-all duration-200",
              tipMode === "fixed"
                ? "bg-white text-primary shadow-sm"
                : "text-slate-500 hover:text-slate-700"
            )}
            data-testid={`button-mode-fixed-${person.id}`}
          >
            $
          </button>
        </div>
      </div>

      {autoGratuityAmount > 0 && (
        <div className="flex items-center gap-1.5 rounded-md bg-amber-50 border border-amber-200 px-2.5 py-1.5" data-testid={`tip-auto-grat-note-${person.id}`}>
          <span className="text-[11px] text-amber-700">Tip of <span className="font-semibold">${(autoGratuityAmount / 100).toFixed(2)}</span> is already included</span>
        </div>
      )}

      {tipMode === "percentage" ? (
        <>
          <div className="grid grid-cols-3 gap-1.5">
            {TIP_PRESETS.map((preset) => (
              <button
                key={preset.value}
                type="button"
                onClick={() => handleSelectPreset(preset.value)}
                className={cn(
                  "relative flex items-center justify-center rounded-lg border-2 p-2 text-xs font-semibold transition-all duration-200",
                  isPresetSelected(preset.value)
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                )}
                data-testid={`button-tip-${preset.value}-${person.id}`}
              >
                {preset.label}
                {isPresetSelected(preset.value) && (
                  <Check className="absolute top-0.5 right-0.5 h-2.5 w-2.5 text-primary" />
                )}
              </button>
            ))}
            <button
              type="button"
              onClick={() => { setShowCustom(true); setCustomTip(""); }}
              className={cn(
                "flex items-center justify-center rounded-lg border-2 p-2 text-xs font-semibold transition-all duration-200",
                showCustom
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
              )}
              data-testid={`button-tip-custom-${person.id}`}
            >
              Custom
            </button>
          </div>

          {showCustom && (
            <div className="flex items-center gap-2">
              <Input
                type="text"
                inputMode="decimal"
                placeholder="Enter %"
                className="rounded-lg text-sm h-9"
                value={customTip}
                onChange={(e) => setCustomTip(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleCustomTipSubmit()}
                data-testid={`input-custom-tip-${person.id}`}
              />
              <span className="text-slate-400 font-medium text-sm">%</span>
              <Button
                size="sm"
                className="h-9 rounded-lg"
                onClick={handleCustomTipSubmit}
                data-testid={`button-save-custom-tip-${person.id}`}
              >
                <Check className="h-4 w-4" />
              </Button>
            </div>
          )}
        </>
      ) : (
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-slate-400">$</span>
          <Input
            type="text"
            inputMode="decimal"
            placeholder="0.00"
            className="rounded-lg text-sm h-9"
            value={fixedAmount}
            onChange={(e) => setFixedAmount(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleFixedSubmit()}
            data-testid={`input-tip-fixed-${person.id}`}
          />
          <Button
            size="sm"
            className="h-9 rounded-lg"
            onClick={handleFixedSubmit}
            data-testid={`button-save-fixed-tip-${person.id}`}
          >
            <Check className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}

function SummaryView({ receipt, isHost, myPersonId }: { receipt: any; isHost: boolean; myPersonId?: number }) {
  const summaryHostPerson = getHostPerson(receipt);
  const hasTransferredHost = isHost && summaryHostPerson && myPersonId && summaryHostPerson.id !== myPersonId;
  const updatePerson = useUpdatePerson();
  const { toast } = useToast();
  const [expandedItemsId, setExpandedItemsId] = useState<number | null>(null);
  const [expandedCardId, setExpandedCardId] = useState<number | null>(myPersonId ?? null);
  const [showPaidBanner, setShowPaidBanner] = useState<string | null>(null);
  const [editingTipPersonId, setEditingTipPersonId] = useState<number | null>(null);
  const [grandTotalExpanded, setGrandTotalExpanded] = useState(false);
  const [showPayModal, setShowPayModal] = useState(false);
  const [showVenmoFallback, setShowVenmoFallback] = useState(false);
  const [editingAutoGratTotal, setEditingAutoGratTotal] = useState(false);
  const [editAutoGratTotalValue, setEditAutoGratTotalValue] = useState("");
  const updateReceipt = useUpdateReceipt();
  const prevPaidRef = useRef<Record<number, boolean>>({});

  useEffect(() => {
    const currentStatuses: Record<number, boolean> = {};
    receipt.people.forEach((p: Person) => { currentStatuses[p.id] = p.paidStatus; });

    const prev = prevPaidRef.current;
    if (!isHost && Object.keys(prev).length > 0) {
      for (const person of receipt.people) {
        if (person.paidStatus && prev[person.id] === false) {
          setShowPaidBanner(person.name);
          const timer = setTimeout(() => setShowPaidBanner(null), 6000);
          prevPaidRef.current = currentStatuses;
          return () => clearTimeout(timer);
        }
      }
    }
    prevPaidRef.current = currentStatuses;
  }, [receipt.people, isHost]);

  if (receipt.people.length === 0 || receipt.items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 px-4" data-testid="empty-state-summary">
        <div className="w-16 h-16 rounded-full bg-slate-50 flex items-center justify-center mb-4">
          <Wallet className="w-8 h-8 text-slate-300" />
        </div>
        <h3 className="text-[15px] font-semibold text-slate-700 mb-1">Add items and people first</h3>
        <p className="text-[13px] text-slate-400 text-center max-w-[220px]">The bill breakdown will appear here once you've added items and people</p>
      </div>
    );
  }

  if (receipt.assignments.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 px-4" data-testid="empty-state-no-assignments">
        <div className="w-16 h-16 rounded-full bg-amber-50 flex items-center justify-center mb-4">
          <Users className="w-8 h-8 text-amber-400" />
        </div>
        <h3 className="text-[15px] font-semibold text-slate-700 mb-1">No items assigned yet</h3>
        <p className="text-[13px] text-slate-400 text-center max-w-[240px]">Assign items to people on the Items tab to see each person's share of the bill</p>
      </div>
    );
  }

  const togglePaid = (personId: number, currentStatus: boolean) => {
    if (!isHost) return;
    const person = receipt.people.find((p: Person) => p.id === personId);
    const newStatus = !currentStatus;
    updatePerson.mutate(
      { id: personId, receiptId: receipt.id, paidStatus: newStatus },
      {
        onSuccess: () => {
          toast({
            title: newStatus ? "Marked as Paid" : "Marked as Unpaid",
            description: `${person?.name || "Person"} has been marked as ${newStatus ? "paid" : "unpaid"}.`,
          });
        },
      }
    );
  };

  const summaryAllItemsSum = receipt.items.reduce((sum: number, item: Item) => sum + item.price, 0);
  const taxPctStr = summaryAllItemsSum > 0 ? (() => { const p = (receipt.tax / summaryAllItemsSum) * 100; return p % 1 === 0 ? p.toFixed(0) : p.toFixed(1); })() : null;
  const summaryAutoGratPct = (receipt.autoGratuity || 0) > 0 ? snapAutoGratPct(receipt.autoGratuity || 0, summaryAllItemsSum, receipt.serviceFee || 0, receipt.tax) : "";

  const treats: Treat[] = receipt.treats || [];

  const computePersonSubtotal = (personId: number) => {
    let sub = 0;
    receipt.items.forEach((item: Item) => {
      const assgns = receipt.assignments.filter((a: any) => a.itemId === item.id);
      const pa = assgns.find((a: any) => a.personId === personId);
      const pQ = pa ? (pa.quantity || 1) : 0;
      if (pQ === 0 && !treats.some((t: Treat) => t.itemId === item.id && t.payerPersonId === personId)) return;
      const totalQ = assgns.reduce((s: number, a: any) => s + (a.quantity || 1), 0);
      if (totalQ === 0) return;
      const sharePrice = item.price / totalQ;
      const itemTreats = treats.filter((t: Treat) => t.itemId === item.id);
      let givenCost = 0;
      let receivedCost = 0;
      itemTreats.filter((t: Treat) => t.payerPersonId === personId).forEach((t: Treat) => {
        const coPayerCount = itemTreats.filter((ct: Treat) => ct.recipientPersonId === t.recipientPersonId).length;
        const totalTreatedQty = itemTreats.filter((ct: Treat) => ct.recipientPersonId === t.recipientPersonId).reduce((s: number, ct: Treat) => s + (ct.quantity || 0), 0);
        const rA = assgns.find((a: any) => a.personId === t.recipientPersonId);
        const rQ = rA ? (rA.quantity || 1) : 0;
        const treatedUnits = Math.min(totalTreatedQty, rQ);
        givenCost += (sharePrice * treatedUnits) / coPayerCount;
      });
      const recipientTreats = itemTreats.filter((t: Treat) => t.recipientPersonId === personId);
      if (recipientTreats.length > 0) {
        const totalTreatedQty = recipientTreats.reduce((s: number, t: Treat) => s + (t.quantity || 0), 0);
        receivedCost = sharePrice * Math.min(totalTreatedQty, pQ);
      }
      sub += Math.max(0, sharePrice * pQ - receivedCost + givenCost);
    });
    return sub;
  };

  const assignedSubtotalSum = receipt.people.reduce((sum: number, p: Person) => sum + computePersonSubtotal(p.id), 0);

  const peopleTotals = receipt.people.map((person: Person) => {
    let subtotal = 0;
    const personItems: { name: string; price: number; splitCount: number }[] = [];

    receipt.items.forEach((item: Item) => {
      const assignments = receipt.assignments.filter((a: any) => a.itemId === item.id);
      const personAssignment = assignments.find((a: any) => a.personId === person.id);
      const pQty = personAssignment ? (personAssignment.quantity || 1) : 0;
      const hasTreatInvolvement = treats.some((t: Treat) => t.itemId === item.id && (t.payerPersonId === person.id || t.recipientPersonId === person.id));
      if (!personAssignment && !hasTreatInvolvement) return;
      const totalQ = assignments.reduce((s: number, a: any) => s + (a.quantity || 1), 0);
      if (totalQ === 0) return;
      const sharePrice = item.price / totalQ;
      const itemTreats = treats.filter((t: Treat) => t.itemId === item.id);
      let givenCost = 0;
      let receivedCost = 0;
      itemTreats.filter((t: Treat) => t.payerPersonId === person.id).forEach((t: Treat) => {
        const coPayerCount = itemTreats.filter((ct: Treat) => ct.recipientPersonId === t.recipientPersonId).length;
        const totalTreatedQty = itemTreats.filter((ct: Treat) => ct.recipientPersonId === t.recipientPersonId).reduce((s: number, ct: Treat) => s + (ct.quantity || 0), 0);
        const rA = assignments.find((a: any) => a.personId === t.recipientPersonId);
        const rQ = rA ? (rA.quantity || 1) : 0;
        const treatedUnits = Math.min(totalTreatedQty, rQ);
        givenCost += (sharePrice * treatedUnits) / coPayerCount;
      });
      const recipientTreats = itemTreats.filter((t: Treat) => t.recipientPersonId === person.id);
      if (recipientTreats.length > 0) {
        const totalTreatedQty = recipientTreats.reduce((s: number, t: Treat) => s + (t.quantity || 0), 0);
        receivedCost = sharePrice * Math.min(totalTreatedQty, pQty);
      }
      const share = Math.max(0, sharePrice * pQty - receivedCost + givenCost);
      if (share > 0) {
        subtotal += share;
        const cleanName = item.name.replace(/^\d+\s*[x×]\s*/i, '');
        const displayName = pQty > 1 ? `${pQty}x ${cleanName}` : cleanName;
        personItems.push({ name: displayName, price: share, splitCount: assignments.length });
      }
    });

    const allItemsSum = receipt.items.reduce((sum: number, item: Item) => sum + item.price, 0);
    
    const ratio = allItemsSum > 0 ? subtotal / allItemsSum : 0;
    const ccFeeTotal = getCcFeeTotal(receipt, allItemsSum);
    const ccFeeShare = ccFeeTotal * ratio;
    const taxDenom = allItemsSum + receipt.serviceFee;
    const taxRate = taxDenom > 0 ? receipt.tax / taxDenom : 0;
    const baseTaxShare = receipt.tax * ratio;
    const extraTaxOnCc = receipt.taxOnCcFee ? taxRate * ccFeeShare : 0;
    const taxShare = baseTaxShare + extraTaxOnCc;
    const feeShare = receipt.serviceFee * ratio;
    const autoGratShare = (receipt.autoGratuity || 0) * ratio;
    const tipAmount = person.tipMode === "fixed"
      ? person.tipFixedAmount
      : subtotal * (person.tipPercentage / 100);
    const peopleCount = receipt.people.length;
    const tableTipAmt = receipt.tableTipAmount || 0;
    const tableTipSplit = receipt.tableTipSplitMethod || "proportional";
    const tableTipTotalCents = receipt.tableTipMode === "fixed"
      ? tableTipAmt
      : allItemsSum * (tableTipAmt / 100);
    const propRatio = assignedSubtotalSum > 0 ? subtotal / assignedSubtotalSum : 0;
    const tableTipShare = tableTipSplit === "even"
      ? (peopleCount > 0 ? tableTipTotalCents / peopleCount : 0)
      : (assignedSubtotalSum > 0 ? tableTipTotalCents * propRatio : (peopleCount > 0 ? tableTipTotalCents / peopleCount : 0));
    const total = subtotal + taxShare + feeShare + autoGratShare + ccFeeShare + tipAmount + tableTipShare;

    return {
      ...person,
      subtotal,
      taxShare,
      feeShare,
      autoGratShare,
      ccFeeShare,
      tipAmount,
      tableTipShare,
      total,
      personItems
    };
  });

  const sortedPeopleTotals = [...peopleTotals].sort((a: any, b: any) => {
    if (myPersonId) {
      if (a.id === myPersonId) return -1;
      if (b.id === myPersonId) return 1;
    }
    return 0;
  });

  const grandTotal = peopleTotals.reduce((sum: number, p: any) => sum + p.total, 0);

  const unassignedItems = receipt.items.filter((item: Item) => 
    !receipt.assignments.some((a: any) => a.itemId === item.id)
  );

  return (
    <div className="space-y-3">
      <h3 className="text-[17px] font-bold font-display text-slate-900" data-testid="text-summary-title">Bill Summary</h3>

      {!isHost && myPersonId && (() => {
        const me = receipt.people.find((p: any) => p.id === myPersonId);
        return me ? (
          <div className="rounded-lg bg-[#F8FBF9] border border-[#D1E7DD] px-3 py-[5px] mb-2 flex items-center gap-2" data-testid="summary-identity-banner">
            <span className="text-[10px] font-semibold tracking-[0.3px] text-[#64748B] uppercase">Viewing as</span>
            <span className="text-[13px] font-semibold text-slate-800">{me.name}</span>
          </div>
        ) : null;
      })()}

      <AnimatePresence>
        {showPaidBanner && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            className="bg-green-600 text-white rounded-xl p-4 flex items-center gap-3 shadow-lg"
            data-testid="paid-notification-banner"
          >
            <div className="bg-white/20 rounded-full p-2">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <p className="font-bold text-sm">Payment Confirmed!</p>
              <p className="text-green-100 text-xs mt-0.5">{showPaidBanner}'s payment has been received by the host.</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {unassignedItems.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 text-amber-800">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-bold">Unassigned Items</p>
            <p className="mt-1 opacity-90">
              {unassignedItems.length} items totaling <strong>${(unassignedItems.reduce((s:number, i:Item) => s + i.price, 0) / 100).toFixed(2)}</strong> are not included below.
            </p>
          </div>
        </div>
      )}


      {peopleTotals.length > 0 && (() => {
        const totalTip = peopleTotals.reduce((s:number, p:any) => s + p.tipAmount, 0);
        const totalTableTip = peopleTotals.reduce((s:number, p:any) => s + (p.tableTipShare || 0), 0);
        const totalSubtotal = peopleTotals.reduce((s:number, p:any) => s + p.subtotal, 0);
        const allItemsSum = receipt.items.reduce((sum: number, item: Item) => sum + item.price, 0);
        const totalCcFee = getCcFeeTotal(receipt, totalSubtotal);
        const taxDenom = allItemsSum + receipt.serviceFee;
        const taxRate = taxDenom > 0 ? receipt.tax / taxDenom : 0;
        const extraTaxOnCc = receipt.taxOnCcFee ? taxRate * totalCcFee : 0;
        const autoGrat = receipt.autoGratuity || 0;
        const taxAndFees = receipt.tax + extraTaxOnCc + receipt.serviceFee + autoGrat + totalCcFee;
        const autoGratPct = (() => {
          return snapAutoGratPct(autoGrat, allItemsSum, receipt.serviceFee || 0, receipt.tax);
        })();


        const combinedTip = autoGrat + totalTableTip + totalTip;
        const baseBeforeTip = grandTotal - combinedTip;

        return (
        <div className="sticky top-0 left-0 right-0 z-40 -mx-4 px-4 pb-2.5 bg-[#f8faf9]">
          <div className="max-w-2xl mx-auto relative">
          {/* Soft green glow halo behind card */}
          <div
            className="absolute -inset-2 rounded-[28px] opacity-70 blur-2xl pointer-events-none"
            aria-hidden="true"
            style={{
              background:
                "radial-gradient(60% 80% at 80% 50%, rgba(16,185,129,0.28) 0%, transparent 70%)",
            }}
          />
          <div
            className="text-black overflow-hidden relative rounded-2xl"
            style={{
              background: "linear-gradient(180deg, #ffffff 0%, #fafefb 100%)",
              backdropFilter: "blur(24px)",
              WebkitBackdropFilter: "blur(24px)",
              border: "1px solid rgba(15,23,42,0.06)",
              boxShadow:
                "0 10px 30px rgba(2,32,22,0.08), 0 2px 6px rgba(0,0,0,0.04), inset 0 1px 0 rgba(255,255,255,1)",
            }}
          >
            {/* Receipt corner flag */}
            <div
              className="absolute top-0 right-0 w-14 h-14 pointer-events-none"
              aria-hidden="true"
              style={{
                background:
                  "linear-gradient(225deg, hsl(160, 84%, 38%) 0%, hsl(160, 70%, 30%) 100%)",
                clipPath: "polygon(100% 0, 0 0, 100% 100%)",
              }}
            />
            <ReceiptIcon
              className="absolute top-1.5 right-1.5 w-3.5 h-3.5 text-white/90 pointer-events-none"
              strokeWidth={2.2}
              aria-hidden="true"
            />
            <div className="flex justify-center pt-1.5 pb-0">
              <div className="w-8 h-0.5 rounded-full bg-emerald-700/15" />
            </div>
            <button
              className="w-full px-5 py-3 relative z-10 text-left"
              onClick={() => {
                const willExpand = !grandTotalExpanded;
                setGrandTotalExpanded(willExpand);
                if (myPersonId) {
                  setExpandedCardId(willExpand ? null : myPersonId);
                }
              }}
              data-testid="button-toggle-grand-total"
            >
              {combinedTip > 0 ? (() => {
                const tipPctStr = (() => {
                  if (autoGrat > 0 && totalTip === 0 && totalTableTip === 0 && autoGratPct > 0) {
                    return autoGratPct % 1 === 0 ? autoGratPct.toFixed(0) : autoGratPct.toFixed(1);
                  }
                  const tipPctRaw = totalSubtotal > 0 ? (combinedTip / totalSubtotal) * 100 : 0;
                  return tipPctRaw > 0 ? (tipPctRaw % 1 === 0 ? tipPctRaw.toFixed(0) : tipPctRaw.toFixed(1)) : null;
                })();
                return (
                  <div style={{ fontVariantNumeric: "tabular-nums" }} data-testid="collapsed-tip-equation">
                    {/* Math row: Total + Tip */}
                    <div className="flex items-center gap-3 pb-2.5 pr-12">
                      <div className="flex-1 min-w-0">
                        <div className="text-[9.5px] text-slate-400 font-bold tracking-[0.14em] uppercase">Total</div>
                        <div className="text-[14px] font-semibold text-slate-600 font-mono">${(baseBeforeTip / 100).toFixed(2)}</div>
                      </div>
                      <div className="text-slate-300 text-[10px] font-bold pb-1">+</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="text-[9.5px] text-slate-400 font-bold tracking-[0.14em] uppercase">Tip</span>
                          {tipPctStr && (
                            <span className="text-[9px] font-bold text-amber-700 bg-amber-100 rounded-full px-1.5 py-[1px] leading-tight">
                              {tipPctStr}%
                            </span>
                          )}
                        </div>
                        <div className="text-[14px] font-semibold text-amber-600 font-mono">${(combinedTip / 100).toFixed(2)}</div>
                      </div>
                    </div>

                    {/* Dotted divider */}
                    <div
                      className="h-px mb-2.5"
                      aria-hidden="true"
                      style={{
                        backgroundImage:
                          "radial-gradient(circle, rgba(16,185,129,0.35) 1px, transparent 1px)",
                        backgroundSize: "6px 1px",
                        backgroundRepeat: "repeat-x",
                      }}
                    />

                    {/* Grand Total row */}
                    <div className="flex items-baseline justify-between">
                      <div className="text-[10.5px] font-bold tracking-[0.16em] uppercase text-emerald-800/80">Grand Total</div>
                      <div className="flex items-center gap-1.5">
                        <motion.span
                          key={grandTotal}
                          initial={{ opacity: 0.6, scale: 0.97 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ duration: 0.2, ease: "easeOut" }}
                          className="font-extrabold leading-none tracking-tight font-display"
                          style={{
                            fontSize: "26px",
                            background:
                              "linear-gradient(135deg, hsl(160, 70%, 22%) 0%, hsl(160, 84%, 40%) 100%)",
                            WebkitBackgroundClip: "text",
                            WebkitTextFillColor: "transparent",
                            backgroundClip: "text",
                          }}
                          data-testid="text-grand-total"
                        >
                          ${(grandTotal / 100).toFixed(2)}
                        </motion.span>
                        <ChevronDown className={cn("h-4 w-4 text-emerald-800/40 transition-transform duration-200", grandTotalExpanded && "rotate-180")} />
                      </div>
                    </div>
                  </div>
                );
              })() : (
                <div className="flex items-center justify-between pr-12">
                  <span className="text-[10.5px] font-bold tracking-[0.16em] uppercase text-emerald-800/80" data-testid="text-grand-total-label">Grand Total</span>
                  <div className="flex items-center gap-1.5">
                    <motion.span
                      key={grandTotal}
                      initial={{ opacity: 0.6, scale: 0.97 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.2, ease: "easeOut" }}
                      className="font-extrabold leading-none tracking-tight font-display"
                      style={{
                        fontSize: "28px",
                        background:
                          "linear-gradient(135deg, hsl(160, 70%, 22%) 0%, hsl(160, 84%, 40%) 100%)",
                        WebkitBackgroundClip: "text",
                        WebkitTextFillColor: "transparent",
                        backgroundClip: "text",
                      }}
                      data-testid="text-grand-total"
                    >
                      ${(grandTotal / 100).toFixed(2)}
                    </motion.span>
                    <ChevronDown className={cn("h-4 w-4 text-emerald-800/40 transition-transform duration-200", grandTotalExpanded && "rotate-180")} />
                  </div>
                </div>
              )}
            </button>

            <AnimatePresence>
            {grandTotalExpanded && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.35, ease: "easeInOut" }}
                className="overflow-hidden"
              >
              <div className="px-4 pb-3 relative z-10">
                <div className="flex w-full overflow-hidden h-2 -mt-0.5" aria-hidden="true">
                  {Array.from({ length: 24 }).map((_, i) => (
                    <div key={i} className="flex-1 h-2" style={{ background: i % 2 === 0 ? "transparent" : "rgba(0,0,0,0.06)" , clipPath: i % 2 === 0 ? "polygon(0 100%, 50% 0, 100% 100%)" : "polygon(0 0, 50% 100%, 100% 0)" }} />
                  ))}
                </div>
                <div className="pt-2.5 space-y-0 text-[12px] text-black/60" style={{ fontVariantNumeric: "tabular-nums" }}>
                  <div className="flex justify-between py-1">
                    <span>Subtotal</span>
                    <span className="text-black/80 font-medium text-right min-w-[80px]" data-testid="text-subtotal">${(totalSubtotal / 100).toFixed(2)}</span>
                  </div>
                  {receipt.tax > 0 && (
                    <>
                    <div className="border-t border-dotted border-black/10" />
                    <div className="flex justify-between py-1">
                      <span>Tax{taxPctStr && <span className="text-amber-600 font-medium"> ({taxPctStr}%)</span>}</span>
                      <span className="text-black/80 font-medium text-right min-w-[80px]" data-testid="text-tax">${((receipt.tax + extraTaxOnCc) / 100).toFixed(2)}</span>
                    </div>
                    </>
                  )}
                  {receipt.serviceFee > 0 && (
                    <>
                    <div className="border-t border-dotted border-black/10" />
                    <div className="flex justify-between py-1">
                      <span>Service Fee</span>
                      <span className="text-black/80 font-medium text-right min-w-[80px]" data-testid="text-service-fee">${(receipt.serviceFee / 100).toFixed(2)}</span>
                    </div>
                    </>
                  )}
                  {autoGrat > 0 && (
                    <>
                    <div className="border-t border-dotted border-black/10" />
                    <div className="flex justify-between py-1">
                      <span>Tip included{autoGratPct > 0 && <span className="text-amber-600 font-medium"> ({autoGratPct}%)</span>}</span>
                      {editingAutoGratTotal ? (
                        <form
                          className="flex items-center gap-1"
                          onSubmit={(e) => {
                            e.preventDefault();
                            const cents = Math.round(parseFloat(editAutoGratTotalValue) * 100);
                            if (!isNaN(cents) && cents >= 0) {
                              updateReceipt.mutate({ id: receipt.id, autoGratuity: cents });
                            }
                            setEditingAutoGratTotal(false);
                          }}
                        >
                          <span className="text-black/80 font-medium">$</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            className="w-[80px] text-right text-black/80 font-medium border border-slate-300 rounded px-1 py-0.5 focus:outline-none focus:ring-1 focus:ring-primary"
                            value={editAutoGratTotalValue}
                            onChange={(e) => setEditAutoGratTotalValue(e.target.value)}
                            autoFocus
                            onBlur={() => {
                              const cents = Math.round(parseFloat(editAutoGratTotalValue) * 100);
                              if (!isNaN(cents) && cents >= 0) {
                                updateReceipt.mutate({ id: receipt.id, autoGratuity: cents });
                              }
                              setEditingAutoGratTotal(false);
                            }}
                            data-testid="input-edit-auto-grat-total"
                          />
                        </form>
                      ) : (
                        <span
                          className="text-black/80 font-medium text-right min-w-[80px] cursor-pointer hover:text-primary transition-colors"
                          onClick={() => { if (isHost) { setEditAutoGratTotalValue((autoGrat / 100).toFixed(2)); setEditingAutoGratTotal(true); } }}
                          data-testid="text-grand-auto-grat"
                        >${(autoGrat / 100).toFixed(2)}</span>
                      )}
                    </div>
                    </>
                  )}
                  {hasCcFee(receipt) && totalCcFee > 0 && (
                    <>
                    <div className="border-t border-dotted border-black/10" />
                    <div className="flex justify-between py-1">
                      <span>{formatCcFeeLabel(receipt)}</span>
                      <span className="text-black/80 font-medium text-right min-w-[80px]" data-testid="text-grand-ccfee">${(totalCcFee / 100).toFixed(2)}</span>
                    </div>
                    </>
                  )}
                  {totalTip > 0 && (() => {
                    const tipPctVal = totalSubtotal > 0 ? (totalTip / totalSubtotal) * 100 : 0;
                    const tipPctStr = tipPctVal > 0 ? (tipPctVal % 1 === 0 ? tipPctVal.toFixed(0) : tipPctVal.toFixed(1)) : null;
                    return (
                    <>
                    <div className="border-t border-dotted border-black/10" />
                    <div className="flex justify-between py-1">
                      <span>{(receipt.autoGratuity || 0) > 0 ? "Additional Tip" : "Tip"}{tipPctStr && <span className="text-amber-600 font-medium"> ({tipPctStr}%)</span>}</span>
                      <span className="text-black/80 font-medium text-right min-w-[80px]" data-testid="text-total-tip">${(totalTip / 100).toFixed(2)}</span>
                    </div>
                    </>
                    );
                  })()}
                  {totalTableTip > 0 && (
                    <>
                    <div className="border-t border-dotted border-black/10" />
                    <div className="flex justify-between py-1">
                      <span>{(receipt.autoGratuity || 0) > 0 ? "Extra Tip" : "Tip"}{receipt.tableTipMode === "percentage" && ` (${receipt.tableTipAmount}%)`}</span>
                      <span className="text-black/80 font-medium text-right min-w-[80px]" data-testid="text-total-table-tip">${(totalTableTip / 100).toFixed(2)}</span>
                    </div>
                    </>
                  )}
                  <div className="border-t-2 border-dashed border-black/15 mt-0.5" />
                  <div className="flex justify-between py-1.5">
                    <span className="text-black font-bold text-[13px]">Grand Total</span>
                    <span className="text-slate-900 font-bold text-sm text-right min-w-[80px]" data-testid="text-grand-total-breakdown">${(grandTotal / 100).toFixed(2)}</span>
                  </div>
                </div>
                {isHost && (
                  <button
                    className="w-full mt-2 py-2 rounded-xl bg-black/5 border border-black/10 text-black text-[13px] font-semibold hover:bg-black/10 transition-colors"
                    onClick={(e) => {
                      e.stopPropagation();
                      const unpaidPeople = peopleTotals.filter((p: any) => !p.paidStatus && p.id !== myPersonId);
                      if (unpaidPeople.length === 0) {
                        toast({ title: "Everyone's paid!", description: "All guests have been marked as paid." });
                        return;
                      }
                      const lines = unpaidPeople.map((p: any) => `${p.name}: $${(p.total / 100).toFixed(2)}`).join("\n");
                      const payUrl = `${window.location.origin}/receipt/${receipt.id}?tab=summary`;
                      const body = `Payment request for "${receipt.title}":\n\n${lines}\n\nPay here: ${payUrl}`;
                      if (navigator.share) {
                        navigator.share({ title: `Payment Request - ${receipt.title}`, text: body });
                      } else {
                        navigator.clipboard.writeText(body);
                        toast({ title: "Copied!", description: "Payment request copied to clipboard." });
                      }
                    }}
                    data-testid="button-send-payment-request"
                  >
                    Send Payment Request
                  </button>
                )}
              </div>
              </motion.div>
            )}
            </AnimatePresence>
          </div>
          </div>
        </div>
        );
      })()}

      {peopleTotals.length > 0 ? (
        (() => {
          const groupedSummary = new Map<string, any[]>();
          const ungroupedSummary: any[] = [];
          sortedPeopleTotals.forEach((p: any) => {
            if (p.groupName) {
              if (!groupedSummary.has(p.groupName)) groupedSummary.set(p.groupName, []);
              groupedSummary.get(p.groupName)!.push(p);
            } else {
              ungroupedSummary.push(p);
            }
          });

          const renderPersonSummary = (person: any) => {
            const isExpanded = expandedCardId === person.id;
            const isMe = myPersonId === person.id;
            return (
            <div key={person.id} className={cn(
              "rounded-2xl transition-all overflow-hidden relative",
              person.paidStatus 
                ? "bg-[var(--bg-subtle)] border border-[var(--green-border)] shadow-sm" 
                : isMe
                  ? "bg-white border border-slate-200 shadow-[0_2px_8px_rgba(0,0,0,0.06)]"
                  : "bg-white border border-slate-200 shadow-[0_1px_4px_rgba(0,0,0,0.04)]"
            )} data-testid={`summary-row-${person.id}`}>
              <div
                className={cn("absolute left-0 top-2 bottom-2 w-[4px] rounded-full", person.paidStatus ? "bg-[var(--green-secondary)]" : isMe ? "bg-slate-700" : "bg-slate-300")}
                style={person.paidStatus ? { background: "linear-gradient(to bottom, hsl(160, 84%, 45%), hsl(160, 84%, 35%))" } : isMe ? { background: "linear-gradient(to bottom, #334155, #475569)" } : {}}
              />
              <div
                className="w-full flex items-center justify-between pl-4 pr-3 py-2.5 cursor-pointer"
                role="button"
                tabIndex={0}
                onClick={() => {
                  const willExpand = !isExpanded;
                  setExpandedCardId(willExpand ? person.id : null);
                  if (willExpand && person.id === myPersonId) {
                    setGrandTotalExpanded(false);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    const willExpand = !isExpanded;
                    setExpandedCardId(willExpand ? person.id : null);
                    if (willExpand && person.id === myPersonId) {
                      setGrandTotalExpanded(false);
                    }
                  }
                }}
                data-testid={`button-expand-card-${person.id}`}
              >
                <div className="flex items-center gap-2">
                  <Avatar className={cn("h-8 w-8 border-2", person.paidStatus ? "border-[var(--green-border)] bg-[var(--bg-subtle)]" : isMe ? "border-slate-300 bg-slate-100" : "border-slate-200 bg-slate-50")}>
                    <AvatarFallback className={cn("font-semibold text-xs", person.paidStatus ? "text-[var(--green-secondary)]" : isMe ? "text-slate-700" : "text-slate-500")}>
                      {person.name.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="text-left">
                    <div className="flex items-center gap-1.5">
                      <span className={cn("font-semibold text-sm", person.paidStatus ? "text-slate-400" : "text-slate-900")}>{person.name}</span>
                      {isMe && (
                        <span className="bg-slate-800 text-white text-[10px] font-bold px-2 py-0.5 rounded-full" data-testid="badge-you">You</span>
                      )}
                    </div>
                    <span className={cn("text-[10px] font-semibold", 
                      person.paidStatus ? "text-[var(--green-secondary)]" : "text-amber-500"
                    )}>
                      {person.paidStatus ? "Paid" : "Owes"}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex flex-col items-end">
                    <span className={cn("font-bold text-lg", person.paidStatus ? "text-[var(--green-primary)]" : "text-slate-900")} data-testid={`text-total-${person.id}`}>
                      ${(person.total / 100).toFixed(2)}
                    </span>
                    <span className="text-[10px] text-slate-400 font-normal">total owed</span>
                  </div>
                  {isMe && !person.paidStatus && (!isHost || hasTransferredHost) && person.total > 0 && (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setShowPayModal(true); }}
                      className="px-3 py-1 rounded-full bg-primary text-white text-xs font-bold hover:bg-primary/90 active:scale-[0.95] transition-all"
                      data-testid="button-inline-pay"
                    >
                      Pay
                    </button>
                  )}
                  <ChevronDown className={cn("h-4 w-4 text-slate-400 transition-transform duration-200", isExpanded && "rotate-180")} />
                </div>
              </div>

              <AnimatePresence>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="pl-4 pr-3 pb-2.5 space-y-2">

              {((isHost && person.id !== myPersonId) || (isMe && hasTransferredHost)) && (
                <button
                  onClick={(e) => { e.stopPropagation(); togglePaid(person.id, person.paidStatus); }}
                  className={cn(
                    "w-full flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition-all border",
                    person.paidStatus
                      ? "bg-[var(--green-bg)] border-[var(--green-border)] text-[var(--text-secondary)] hover:bg-[#DCFCE7]"
                      : "bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100"
                  )}
                  data-testid={`button-toggle-paid-${person.id}`}
                >
                  {person.paidStatus ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      Paid — Tap to Undo
                    </>
                  ) : (
                    <>
                      <Circle className="w-4 h-4" />
                      Mark as Paid
                    </>
                  )}
                </button>
              )}

              {person.personItems.length > 0 && (
                <button
                  className="w-full flex items-center justify-between text-[13px] text-slate-600 hover:text-slate-800 py-1.5 rounded-lg hover:bg-slate-50 transition-colors"
                  onClick={(e) => { e.stopPropagation(); setExpandedItemsId(expandedItemsId === person.id ? null : person.id); }}
                  data-testid={`button-view-items-${person.id}`}
                >
                  <span className="flex items-center gap-1.5 font-semibold">
                    <CheckSquare className="h-3.5 w-3.5 text-slate-400" />
                    {person.personItems.length} {person.personItems.length === 1 ? 'item' : 'items'}
                  </span>
                  <ChevronDown className={cn("h-3.5 w-3.5 transition-transform duration-200", expandedItemsId === person.id && "rotate-180")} />
                </button>
              )}

              <AnimatePresence>
                {expandedItemsId === person.id && person.personItems.length > 0 && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="bg-slate-50 rounded-lg p-2.5 space-y-1.5">
                      {person.personItems.map((item: any, idx: number) => (
                        <div key={idx} className="flex items-center justify-between text-xs" data-testid={`item-detail-${person.id}-${idx}`}>
                          <span className="flex items-center gap-1.5 text-slate-600">
                            {item.name}
                          </span>
                          <span className={cn("font-medium", item.price < 0 ? "text-red-500" : "text-slate-700")}>{item.price < 0 ? `-$${(Math.abs(item.price) / 100).toFixed(2)}` : `$${(item.price / 100).toFixed(2)}`}</span>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="space-y-0 text-[13px] border-t border-slate-100 pt-2" style={{ fontVariantNumeric: "tabular-nums" }}>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-500">Subtotal</span>
                    <span className="text-slate-700 font-medium" data-testid={`text-subtotal-${person.id}`}>${(person.subtotal / 100).toFixed(2)}</span>
                  </div>
                  {receipt.tax > 0 && (
                    <div className="flex justify-between py-0.5 pl-2">
                      <span className="text-slate-400 text-[12px]">Tax{taxPctStr && <span className="text-amber-500 font-medium"> ({taxPctStr}%)</span>}</span>
                      <span className="text-slate-500 text-[12px]" data-testid={`text-tax-${person.id}`}>${(person.taxShare / 100).toFixed(2)}</span>
                    </div>
                  )}
                  {person.feeShare > 0 && (
                    <div className="flex justify-between py-0.5 pl-2">
                      <span className="text-slate-400 text-[12px]">Fees</span>
                      <span className="text-slate-500 text-[12px]" data-testid={`text-fees-${person.id}`}>${(person.feeShare / 100).toFixed(2)}</span>
                    </div>
                  )}
                  {hasCcFee(receipt) && person.ccFeeShare > 0 && (
                    <>
                    <div className="border-t border-slate-100 my-1" />
                    <div className="flex justify-between py-1">
                      <span className="text-slate-600 font-medium">{formatCcFeeLabel(receipt)}</span>
                      <span className="text-slate-700 font-medium" data-testid={`text-ccfee-${person.id}`}>${(person.ccFeeShare / 100).toFixed(2)}</span>
                    </div>
                    </>
                  )}
                  {person.autoGratShare > 0 && (
                    <>
                    <div className="border-t border-slate-100 my-1" />
                    <div className="flex justify-between py-1">
                      <span className="text-slate-700 font-semibold">Tip Included{summaryAutoGratPct && <span className="text-amber-600 font-medium"> ({summaryAutoGratPct}%)</span>}</span>
                      <span className="text-[var(--green-primary)] font-semibold" data-testid={`text-autograt-${person.id}`}>${(person.autoGratShare / 100).toFixed(2)}</span>
                    </div>
                    </>
                  )}
                  {(person.tipAmount > 0 || person.tableTipShare <= 0) && (
                  <>
                  <div
                    className="flex justify-between items-center cursor-pointer bg-primary/5 hover:bg-primary/10 border border-primary/15 -mx-1 px-2.5 py-2 rounded-xl transition-colors mt-1"
                    onClick={(e) => { e.stopPropagation(); setEditingTipPersonId(editingTipPersonId === person.id ? null : person.id); }}
                    data-testid={`button-edit-tip-${person.id}`}
                  >
                    <span className="text-slate-600 font-semibold flex items-center gap-1.5">
                      {(receipt.autoGratuity || 0) > 0 ? "Add more tip?" : "Tip"}
                      {person.tipAmount > 0 && person.tipMode === "percentage" && person.tipPercentage > 0 && (
                        <span className="text-primary font-bold">({person.tipPercentage}%)</span>
                      )}
                      <span className="text-sm">✏️</span>
                    </span>
                    <span className="text-slate-800 font-bold" data-testid={`text-tip-${person.id}`}>${(person.tipAmount / 100).toFixed(2)}</span>
                  </div>
                  </>
                  )}
                  {person.tableTipShare > 0 && (
                    <div className="flex justify-between py-1">
                      <span className="text-slate-500">{(receipt.autoGratuity || 0) > 0 ? "Extra Tip" : "Tip"} <span className="text-[10px] text-slate-400">({(receipt.tableTipSplitMethod || "proportional") === "proportional" ? "proportional" : "even"})</span></span>
                      <span className="text-slate-700 font-medium" data-testid={`text-table-tip-${person.id}`}>${(person.tableTipShare / 100).toFixed(2)}</span>
                    </div>
                  )}
              </div>

              <Dialog open={editingTipPersonId === person.id} onOpenChange={(open) => { if (!open) setEditingTipPersonId(null); }}>
                <DialogContent className="max-w-[340px] rounded-2xl p-5">
                  <DialogHeader>
                    <DialogTitle className="text-base font-bold text-center">
                      {(receipt.autoGratuity || 0) > 0 ? "Add More Tip" : "Set Tip"} — {person.name}
                    </DialogTitle>
                    <DialogDescription className="sr-only">Choose a tip amount for {person.name}</DialogDescription>
                  </DialogHeader>
                  <TipEditor
                    person={person}
                    receiptId={receipt.id}
                    autoGratuityAmount={person.autoGratShare}
                    onClose={() => setEditingTipPersonId(null)}
                  />
                </DialogContent>
              </Dialog>

                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
          };

          return (
            <div className="space-y-2.5" data-testid="summary-list">
              {ungroupedSummary.map(renderPersonSummary)}
              {Array.from(groupedSummary.entries()).map(([groupName, members]) => (
                <div key={groupName} className="space-y-2">
                  <div className="flex items-center gap-2 px-1">
                    <Users className="w-4 h-4 text-slate-400" />
                    <span className="text-sm font-bold text-slate-700">{groupName}</span>
                    <span className="text-xs text-slate-400">({members.length})</span>
                    <span className="text-xs font-semibold text-slate-600 ml-auto">
                      ${(members.reduce((s: number, p: any) => s + p.total, 0) / 100).toFixed(2)}
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {members.map(renderPersonSummary)}
                  </div>
                </div>
              ))}
            </div>
          );
        })()
      ) : (
        <div className="text-center py-12 text-slate-400">
          <Users className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p className="font-medium">Add people and assign items to see the summary.</p>
        </div>
      )}

      {(!isHost || hasTransferredHost) && myPersonId && (() => {
        const myTotal = peopleTotals.find((p: any) => p.id === myPersonId);
        const hostPerson = getHostPerson(receipt);
        if (!myTotal || !hostPerson || myTotal.id === hostPerson.id || myTotal.paidStatus || myTotal.total <= 0) return null;
        const amountDollars = (myTotal.total / 100).toFixed(2);
        const hostName = hostPerson.name;
        const note = encodeURIComponent(`${receipt.title} - bill split`);
        const venmoWebUrl = `https://venmo.com/?txn=pay&amount=${amountDollars}&note=${note}`;

        const tryOpenVenmo = () => {
          window.open(venmoWebUrl, "_blank");
        };

        return (
          <>
            <Dialog open={showVenmoFallback} onOpenChange={setShowVenmoFallback}>
              <DialogContent className="rounded-2xl max-w-sm mx-auto p-0 overflow-hidden">
                <div className="px-6 pt-6 pb-2 text-center">
                  <p className="text-sm text-slate-500">Venmo could not be opened on this device.</p>
                  <p className="text-2xl font-extrabold font-display text-slate-900 mt-2">${amountDollars}</p>
                  <p className="text-sm text-slate-500 mt-1">owed to {hostName}</p>
                </div>
                <div className="px-6 pb-6 space-y-2">
                  <button
                    onClick={() => {
                      window.open(venmoWebUrl, "_blank");
                      setShowVenmoFallback(false);
                    }}
                    className="flex items-center gap-3 w-full px-4 py-3.5 rounded-xl bg-[#008CFF] hover:bg-[#0070CC] active:scale-[0.98] transition-all text-white font-semibold text-[15px]"
                    data-testid="button-venmo-web"
                  >
                    <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center font-bold text-sm shrink-0">V</div>
                    <span className="flex-1">Open Venmo Website</span>
                  </button>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(amountDollars);
                      toast({ title: "Amount copied!", description: `$${amountDollars} copied to clipboard.` });
                    }}
                    className="flex items-center gap-3 w-full px-4 py-3.5 rounded-xl border border-slate-200 hover:border-slate-300 hover:shadow-sm active:scale-[0.98] transition-all bg-white text-left"
                    data-testid="button-fallback-copy-amount"
                  >
                    <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
                      <DollarSign className="w-4 h-4 text-slate-500" />
                    </div>
                    <span className="text-[15px] font-semibold text-slate-800 flex-1">Copy amount</span>
                  </button>
                  <button
                    onClick={() => {
                      const noteText = decodeURIComponent(note);
                      navigator.clipboard.writeText(noteText);
                      toast({ title: "Note copied!", description: `"${noteText}" copied to clipboard.` });
                    }}
                    className="flex items-center gap-3 w-full px-4 py-3.5 rounded-xl border border-slate-200 hover:border-slate-300 hover:shadow-sm active:scale-[0.98] transition-all bg-white text-left"
                    data-testid="button-fallback-copy-note"
                  >
                    <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
                      <Copy className="w-4 h-4 text-slate-500" />
                    </div>
                    <span className="text-[15px] font-semibold text-slate-800 flex-1">Copy payment note</span>
                  </button>
                  <button
                    onClick={() => setShowVenmoFallback(false)}
                    className="w-full py-3 rounded-xl text-sm font-medium text-slate-400 hover:text-slate-600 transition-colors mt-1"
                    data-testid="button-fallback-close"
                  >
                    Close
                  </button>
                </div>
              </DialogContent>
            </Dialog>

            <Dialog open={showPayModal} onOpenChange={setShowPayModal}>
              <DialogContent className="rounded-t-2xl rounded-b-none sm:rounded-2xl max-w-sm mx-auto p-0 overflow-hidden fixed bottom-0 sm:bottom-auto sm:top-[50%] sm:translate-y-[-50%] translate-y-0 data-[state=open]:slide-in-from-bottom">
                    <div className="px-5 pt-5 pb-3">
                      <div className="flex justify-center mb-3 sm:hidden">
                        <div className="w-10 h-1 rounded-full bg-slate-200" />
                      </div>
                      <p className="text-[15px] font-bold text-slate-900" data-testid="pay-modal-title">Pay {hostName}</p>
                      <p className="text-[12px] text-[#64748B] mt-0.5">You owe ${amountDollars}</p>

                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(amountDollars);
                          toast({ title: "Copied!", description: `$${amountDollars} copied to clipboard.` });
                        }}
                        className="mt-3 w-full bg-[var(--bg-subtle)] border border-[var(--border-light)] rounded-xl px-4 py-3 text-center relative group active:scale-[0.98] transition-all"
                        data-testid="pay-modal-amount-card"
                      >
                        <p className="text-[11px] font-medium text-[#64748B] uppercase tracking-wider">Amount Due</p>
                        <p className="text-[28px] font-extrabold font-display text-[var(--green-primary)] mt-0.5">${amountDollars}</p>
                        <div className="absolute top-2.5 right-2.5 opacity-40 group-hover:opacity-70 transition-opacity">
                          <Copy className="w-3.5 h-3.5 text-[#64748B]" />
                        </div>
                      </button>
                    </div>

                    <div className="px-5 pb-2">
                      <p className="text-[11px] font-semibold text-[#94A3B8] uppercase tracking-wider mb-2">Payment Methods</p>
                      <div className="space-y-1.5">
                        <button
                          onClick={() => {
                            tryOpenVenmo();
                          }}
                          className="flex items-center gap-3 w-full px-3.5 py-3 rounded-xl bg-[#008CFF] hover:bg-[#0070CC] active:scale-[0.98] transition-all text-white font-semibold text-[14px]"
                          data-testid="button-pay-venmo"
                        >
                          <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                            <SiVenmo className="w-3.5 h-3.5 text-white" />
                          </div>
                          <span className="flex-1 text-left">Venmo</span>
                          <span className="text-white/60 text-[11px]">Open app</span>
                        </button>
                        <button
                          onClick={() => {
                            const body = encodeURIComponent(`Hi ${hostName}! Sending $${amountDollars} for ${receipt.title}.`);
                            window.location.href = `sms:&body=${body}`;
                          }}
                          className="flex items-center gap-3 w-full px-3.5 py-3 rounded-xl bg-black hover:bg-gray-800 active:scale-[0.98] transition-all text-white font-semibold text-[14px]"
                          data-testid="button-pay-apple-cash"
                        >
                          <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                            <SiApple className="w-3.5 h-3.5 text-white" />
                          </div>
                          <span className="flex-1 text-left">Apple Cash</span>
                          <span className="text-white/60 text-[11px]">Use in Messages</span>
                        </button>
                      </div>
                    </div>


                    <div className="px-5 pb-5">
                      <button
                        onClick={() => setShowPayModal(false)}
                        className="w-full py-2.5 rounded-xl text-[13px] font-medium text-[#94A3B8] hover:text-slate-600 transition-colors"
                        data-testid="button-cancel-pay"
                      >
                        Cancel
                      </button>
                    </div>
                </DialogContent>
              </Dialog>
            </>
          );
        })()}


    </div>
  );
}

function EditReceiptDialog({ receiptId, title, tax, serviceFee, creditCardFeePercent, creditCardFeeFlat, creditCardFeeMode, taxOnCcFee, tableTipAmount, tableTipMode, tableTipSplitMethod, autoGratuity, people, items, onClose }: {
  receiptId: number;
  title: string;
  tax: number;
  serviceFee: number;
  creditCardFeePercent: number;
  creditCardFeeFlat: number;
  creditCardFeeMode: string;
  taxOnCcFee: boolean;
  tableTipAmount: number;
  tableTipMode: string;
  tableTipSplitMethod: string;
  autoGratuity: number;
  people: Person[];
  items: Item[];
  onClose: () => void;
}) {
  const [editTitle, setEditTitle] = useState(title);
  const [editTax, setEditTax] = useState((tax / 100).toFixed(2));
  const [editFee, setEditFee] = useState((serviceFee / 100).toFixed(2));
  const [ccMode, setCcMode] = useState<"percentage" | "fixed">(creditCardFeeMode === "fixed" ? "fixed" : "percentage");
  const [editCCPct, setEditCCPct] = useState((creditCardFeePercent / 100).toFixed(creditCardFeePercent % 100 === 0 ? 0 : creditCardFeePercent % 10 === 0 ? 1 : 2));
  const [editCCFlat, setEditCCFlat] = useState((creditCardFeeFlat / 100).toFixed(2));
  const [taxCcFee, setTaxCcFee] = useState(taxOnCcFee);
  const updateReceipt = useUpdateReceipt();
  const updatePerson = useUpdatePerson();

  const isExtraTipMode = autoGratuity > 0;

  const TABLE_TIP_PRESETS_DIALOG = [15, 18, 20, 25];

  const personTipPct = people[0]?.tipPercentage || 0;
  const personTipFixed = people[0]?.tipFixedAmount || 0;
  const personTipMode = people[0]?.tipMode === "fixed" ? "fixed" : "percentage";

  const effectiveTipMode = tableTipAmount > 0
    ? (tableTipMode === "fixed" ? "fixed" : "percentage")
    : (personTipMode as "percentage" | "fixed");
  const effectiveTipPct = tableTipAmount > 0 && tableTipMode === "percentage"
    ? tableTipAmount
    : personTipPct;
  const effectiveTipFixed = tableTipAmount > 0 && tableTipMode === "fixed"
    ? tableTipAmount
    : personTipFixed;

  const [editTableTipMode, setEditTableTipMode] = useState<"percentage" | "fixed">(
    effectiveTipMode === "fixed" ? "fixed" : "percentage"
  );
  const [editTableTipPct, setEditTableTipPct] = useState(
    effectiveTipMode === "percentage" ? String(effectiveTipPct || "") : ""
  );
  const [editTableTipFixed, setEditTableTipFixed] = useState(
    effectiveTipMode === "fixed" ? ((effectiveTipFixed || 0) / 100).toFixed(2) : ""
  );
  const [showCustomTableTip, setShowCustomTableTip] = useState(
    effectiveTipMode === "percentage" && effectiveTipPct > 0 && !TABLE_TIP_PRESETS_DIALOG.includes(effectiveTipPct)
  );
  const [editTableTipSplitMethod, setEditTableTipSplitMethod] = useState<"even" | "proportional">(
    tableTipSplitMethod === "even" ? "even" : "proportional"
  );

  const feeValue = parseFloat(editFee || "0");
  const ccPctValue = parseFloat(editCCPct || "0");
  const ccFlatValue = parseFloat(editCCFlat || "0");
  const hasCcFee = ccMode === "percentage" ? ccPctValue > 0 : ccFlatValue > 0;

  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    setIsSaving(true);
    const taxCents = Math.round(parseFloat(editTax || "0") * 100);
    const feeCents = Math.round(feeValue * 100);
    const ccPctStored = Math.round(ccPctValue * 100);
    const ccFlatCents = Math.round(ccFlatValue * 100);

    try {
      const savedTableTipAmount = editTableTipMode === "fixed"
        ? Math.round(parseFloat(editTableTipFixed || "0") * 100)
        : parseInt(editTableTipPct || "0", 10);
      await updateReceipt.mutateAsync(
        { id: receiptId, title: editTitle || title, tax: taxCents, serviceFee: feeCents, creditCardFeePercent: ccPctStored, creditCardFeeFlat: ccFlatCents, creditCardFeeMode: ccMode, taxOnCcFee: taxCcFee, tableTipAmount: savedTableTipAmount, tableTipMode: editTableTipMode, tableTipSplitMethod: editTableTipSplitMethod }
      );
      await Promise.all(people.map(person =>
        updatePerson.mutateAsync({
          id: person.id,
          receiptId,
          tipMode: "fixed",
          tipPercentage: 0,
          tipFixedAmount: 0,
        })
      ));

      onClose();
    } catch {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[400px] rounded-3xl p-0 flex flex-col max-h-[90vh] top-[5vh] translate-y-0">
        <div className="px-6 pt-6 pb-2 shrink-0">
          <DialogHeader>
            <DialogTitle className="font-display text-lg">Edit Tax, Fees & Tip</DialogTitle>
          </DialogHeader>
        </div>
        <div className="space-y-2 overflow-y-auto px-6 flex-1 min-h-0">
          <div className="space-y-1">
            <Label className="text-xs">Title</Label>
            <Input
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              placeholder="Receipt name"
              className="h-9"
              data-testid="input-edit-title"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Tax ($)</Label>
              <Input
                type="text"
                inputMode="decimal"
                value={editTax}
                onChange={(e) => setEditTax(e.target.value)}
                placeholder="0.00"
                className="h-9"
                data-testid="input-edit-tax"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Svc Fee ($)</Label>
              <Input
                type="text"
                inputMode="decimal"
                value={editFee}
                onChange={(e) => setEditFee(e.target.value)}
                placeholder="0.00"
                className="h-9"
                data-testid="input-edit-fee"
              />
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <Label className="text-xs">CC Fee</Label>
                <button
                  type="button"
                  onClick={() => setCcMode(ccMode === "percentage" ? "fixed" : "percentage")}
                  className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
                  data-testid="button-toggle-cc-mode"
                >
                  {ccMode === "percentage" ? "%" : "$"}
                </button>
              </div>
              {ccMode === "percentage" ? (
                <Input
                  type="text"
                  inputMode="decimal"
                  value={editCCPct}
                  onChange={(e) => setEditCCPct(e.target.value)}
                  placeholder="0"
                  className="h-9"
                  data-testid="input-edit-ccfee"
                />
              ) : (
                <Input
                  type="text"
                  inputMode="decimal"
                  value={editCCFlat}
                  onChange={(e) => setEditCCFlat(e.target.value)}
                  placeholder="0.00"
                  className="h-9"
                  data-testid="input-edit-ccfee-flat"
                />
              )}
            </div>
          </div>
          {hasCcFee && (
            <label
              className="flex items-center gap-2 p-2 rounded-lg border border-blue-200 bg-blue-50 cursor-pointer select-none"
              data-testid="toggle-tax-cc-fee"
            >
              <Checkbox
                checked={taxCcFee}
                onCheckedChange={(checked) => setTaxCcFee(checked === true)}
                className="data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600"
              />
              <span className="text-sm font-medium text-blue-900">Tax the CC fee</span>
            </label>
          )}
          <div className="p-2 rounded-lg border border-slate-200 bg-white space-y-1.5" data-testid="dialog-table-tip-section">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-primary">{isExtraTipMode ? "Extra Tip (shared)" : "Table Tip"}</span>
              <button
                type="button"
                onClick={() => {
                  if (editTableTipMode === "percentage") {
                    setEditTableTipMode("fixed");
                    setEditTableTipPct("");
                    setShowCustomTableTip(false);
                  } else {
                    setEditTableTipMode("percentage");
                    setEditTableTipFixed("");
                    setShowCustomTableTip(false);
                  }
                }}
                className="text-xs font-medium px-2 py-0.5 rounded-full border border-slate-300 bg-slate-50 text-slate-600 hover:bg-slate-100 transition-colors"
                data-testid="toggle-dialog-table-tip-mode"
              >
                {editTableTipMode === "percentage" ? "Switch to $" : "Switch to %"}
              </button>
            </div>
            <p className="text-[11px] text-slate-400">{isExtraTipMode ? "Applied across the table" : "Applied to the whole bill"}</p>
            {isExtraTipMode && (
              <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-amber-50 border border-amber-200">
                <span className="text-[11px] text-amber-800">Tip of <span className="font-semibold">${(autoGratuity / 100).toFixed(2)}</span> already included</span>
              </div>
            )}
            {editTableTipMode === "percentage" ? (
              <div className="flex flex-wrap gap-1.5">
                {TABLE_TIP_PRESETS_DIALOG.map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => { setEditTableTipPct(String(pct)); setShowCustomTableTip(false); }}
                    className={`px-2.5 py-1 rounded-lg text-sm font-medium transition-colors ${
                      !showCustomTableTip && parseInt(editTableTipPct) === pct
                        ? "bg-primary text-white"
                        : "bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100"
                    }`}
                    data-testid={`dialog-table-tip-preset-${pct}`}
                  >
                    {pct}%
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowCustomTableTip(true)}
                  className={`px-2.5 py-1 rounded-lg text-sm font-medium transition-colors ${
                    showCustomTableTip
                      ? "bg-primary text-white"
                      : "bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                  data-testid="dialog-table-tip-preset-custom"
                >
                  Custom
                </button>
              </div>
            ) : null}
            {editTableTipMode === "percentage" && (
              <div className="relative">
                <Input
                  type="text"
                  inputMode="decimal"
                  value={editTableTipPct}
                  onChange={(e) => { setEditTableTipPct(e.target.value); setShowCustomTableTip(true); }}
                  className="pr-8 bg-white h-9"
                  placeholder="0"
                  data-testid="input-dialog-table-tip-custom-pct"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">%</span>
              </div>
            )}
            {editTableTipMode === "fixed" && (
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">$</span>
                <Input
                  type="text"
                  inputMode="decimal"
                  value={editTableTipFixed}
                  onChange={(e) => setEditTableTipFixed(e.target.value)}
                  className="pl-7 bg-white h-9"
                  placeholder="0.00"
                  data-testid="input-dialog-table-tip-fixed"
                />
              </div>
            )}
            <div className="flex gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => setEditTableTipSplitMethod("even")}
                className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-medium transition-colors text-center ${
                  editTableTipSplitMethod === "even"
                    ? "bg-primary text-white"
                    : "bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100"
                }`}
                data-testid="dialog-split-even"
              >
                Even Split
              </button>
              <button
                type="button"
                onClick={() => setEditTableTipSplitMethod("proportional")}
                className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-medium transition-colors text-center ${
                  editTableTipSplitMethod === "proportional"
                    ? "bg-primary text-white"
                    : "bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100"
                }`}
                data-testid="dialog-split-proportional"
              >
                Proportional
              </button>
            </div>
          </div>
        </div>
        <div className="flex gap-2 px-6 pb-6 pt-3 shrink-0 border-t border-slate-100">
            <Button variant="outline" className="flex-1" onClick={onClose} data-testid="button-cancel-edit">
              Cancel
            </Button>
            <Button
              className="flex-1"
              onClick={handleSave}
              disabled={isSaving}
              data-testid="button-save-receipt"
            >
              {isSaving ? "Saving..." : "Save Changes"}
            </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SplitEvenlyButton({ receiptId, items, people, receipt }: {
  receiptId: number;
  items: Item[];
  people: Person[];
  receipt: any;
}) {
  const updateAssignments = useUpdateAssignments();
  const updateReceipt = useUpdateReceipt();
  const updatePerson = useUpdatePerson();
  const { toast } = useToast();
  const [isPending, setIsPending] = useState(false);
  const [showTipPopup, setShowTipPopup] = useState(false);
  const [tipMode, setTipMode] = useState<"percentage" | "fixed">("percentage");
  const [tipPct, setTipPct] = useState("20");
  const [tipFixed, setTipFixed] = useState("0.00");
  const [showCustom, setShowCustom] = useState(false);
  const [isSavingTip, setIsSavingTip] = useState(false);
  const TIP_OPTIONS = [15, 18, 20, 25];

  const hasAutoGratuity = (receipt.autoGratuity || 0) > 0;

  const hasTipAlready = hasAutoGratuity;
  const existingTipDisplay = hasAutoGratuity
    ? (receipt.autoGratuity / 100).toFixed(2)
    : "0.00";

  const allPersonIds = people.map(p => p.id);
  const isAllSplit = items.length > 0 && people.length > 0 && items.every(item => {
    const itemAssigns = (receipt.assignments || []).filter((a: any) => a.itemId === item.id);
    return people.every(p => itemAssigns.some((a: any) => a.personId === p.id));
  });

  const handleSplitEvenly = async () => {
    setIsPending(true);
    try {
      if (isAllSplit) {
        for (const item of items) {
          await updateAssignments.mutateAsync({ itemId: item.id, receiptId, personIds: [] });
        }
        toast({ title: "Assignments cleared", description: "You can now assign items manually." });
      } else {
        for (const item of items) {
          await updateAssignments.mutateAsync({ itemId: item.id, receiptId, personIds: allPersonIds });
        }
        toast({ title: "Split evenly", description: "All items assigned to everyone." });
        if (hasTipAlready) {
          const existingMode = receipt.tableTipMode === "fixed" ? "fixed" : "percentage";
          const existingAmount = receipt.tableTipAmount || 0;
          if (existingAmount > 0) {
            setTipMode(existingMode);
            if (existingMode === "percentage") {
              setTipPct(String(existingAmount));
              setShowCustom(!TIP_OPTIONS.includes(existingAmount));
            } else {
              setTipFixed((existingAmount / 100).toFixed(2));
              setShowCustom(false);
            }
          } else {
            setTipPct("0");
            setTipMode("percentage");
            setTipFixed("0.00");
            setShowCustom(false);
          }
        } else {
          const fp = people[0];
          const currentMode = fp?.tipMode === "fixed" ? "fixed" : "percentage";
          const currentPct = fp?.tipPercentage || 0;
          const currentFixed = fp?.tipFixedAmount || 0;
          setTipMode(currentMode);
          if (currentMode === "percentage") {
            const pctVal = currentPct > 0 ? currentPct : 15;
            setTipPct(String(pctVal));
            setShowCustom(!TIP_OPTIONS.includes(pctVal));
          } else {
            setTipFixed((currentFixed / 100).toFixed(2));
            setShowCustom(false);
          }
        }
        setShowTipPopup(true);
      }
    } catch {
      toast({ title: "Error", description: "Could not update assignments.", variant: "destructive" });
    }
    setIsPending(false);
  };

  const handleSaveTip = async () => {
    setIsSavingTip(true);
    try {
      if (hasTipAlready) {
        const tableTipAmount = tipMode === "fixed"
          ? Math.round(parseFloat(tipFixed || "0") * 100)
          : parseInt(tipPct || "0", 10);
        await updateReceipt.mutateAsync({
          id: receiptId,
          tableTipAmount,
          tableTipMode: tipMode,
          tableTipSplitMethod: "even",
        });
        toast({ title: "Extra tip set", description: "Extra tip will be split evenly across the table." });
      } else {
        const pctValue = parseInt(tipPct || "0", 10);
        const fixedValue = Math.round(parseFloat(tipFixed || "0") * 100);
        await Promise.all(people.map(person =>
          updatePerson.mutateAsync({
            id: person.id,
            receiptId,
            tipMode: tipMode,
            tipPercentage: tipMode === "percentage" ? pctValue : 0,
            tipFixedAmount: tipMode === "fixed" ? fixedValue : 0,
          })
        ));
        await updateReceipt.mutateAsync({
          id: receiptId,
          tableTipAmount: 0,
          tableTipMode: "fixed",
          tableTipSplitMethod: "even",
        });
        toast({ title: "Tip updated", description: "Tip has been set for everyone." });
      }
      setShowTipPopup(false);
    } catch {
      toast({ title: "Error", description: "Could not save tip.", variant: "destructive" });
    }
    setIsSavingTip(false);
  };

  const handleSkip = async () => {
    setShowTipPopup(false);
  };

  return (
    <>
      <button
        className={cn(
          "w-full flex items-center justify-between rounded-lg px-2.5 py-1.5 transition-colors disabled:opacity-50",
          isAllSplit
            ? "bg-[var(--bg-subtle)] border border-[var(--green-border)]"
            : "bg-white border border-[var(--border-light)]"
        )}
        onClick={handleSplitEvenly}
        disabled={isPending}
        data-testid="button-split-evenly"
      >
        <span className={cn(
          "text-[13px] font-medium",
          isAllSplit ? "text-[var(--text-secondary)]" : "text-[#334155]"
        )}>
          {isPending ? "Updating..." : "Split Evenly Among Everyone"}
        </span>
        <div className={cn(
          "w-9 h-5 rounded-full relative transition-colors duration-200",
          isAllSplit ? "bg-[var(--green-secondary)]" : "bg-slate-200"
        )}>
          <div className={cn(
            "absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-200",
            isAllSplit ? "translate-x-[18px]" : "translate-x-0.5"
          )} />
        </div>
      </button>

      <Dialog open={showTipPopup} onOpenChange={(open) => !open && setShowTipPopup(false)}>
        <DialogContent className="sm:max-w-[360px] rounded-3xl" data-testid="tip-popup-dialog">
          <DialogHeader>
            <DialogTitle className="font-display text-lg">
              {hasTipAlready ? "Add Extra Tip" : "Edit Table Tip"}
            </DialogTitle>
          </DialogHeader>
          {hasTipAlready && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200" data-testid="tip-popup-gratuity-note">
              <span className="text-xs text-amber-800">
                Tip of <span className="font-semibold">${existingTipDisplay}</span> already included
              </span>
            </div>
          )}
          <div className="p-3 rounded-xl border border-slate-200 bg-white space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-primary">
                {hasTipAlready ? "Extra Tip (shared)" : "Tip"}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (tipMode === "percentage") {
                    setTipMode("fixed");
                  } else {
                    setTipMode("percentage");
                    setShowCustom(false);
                  }
                }}
                className="text-xs font-medium px-2 py-0.5 rounded-full border border-slate-300 bg-slate-50 text-slate-600 hover:bg-slate-100 transition-colors"
                data-testid="tip-popup-toggle-mode"
              >
                {tipMode === "percentage" ? "Switch to $" : "Switch to %"}
              </button>
            </div>
            <p className="text-[11px] text-slate-500">{hasTipAlready ? "Applied across the table" : "Applied to the whole bill"}</p>
            {tipMode === "percentage" ? (
              <div className="flex flex-wrap gap-1.5">
                {TIP_OPTIONS.map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => { setTipPct(String(pct)); setShowCustom(false); }}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                      !showCustom && parseInt(tipPct) === pct
                        ? "bg-primary text-white"
                        : "bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100"
                    }`}
                    data-testid={`tip-popup-preset-${pct}`}
                  >
                    {pct}%
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowCustom(true)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                    showCustom
                      ? "bg-primary text-white"
                      : "bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                  data-testid="tip-popup-preset-custom"
                >
                  Custom
                </button>
              </div>
            ) : null}
            {tipMode === "percentage" && showCustom && (
              <div className="relative">
                <Input
                  type="text"
                  inputMode="decimal"
                  value={tipPct}
                  onChange={(e) => setTipPct(e.target.value)}
                  className="pr-8 bg-white h-9"
                  placeholder="0"
                  data-testid="tip-popup-custom-pct"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">%</span>
              </div>
            )}
            {tipMode === "fixed" && (
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">$</span>
                <Input
                  type="text"
                  inputMode="decimal"
                  value={tipFixed}
                  onChange={(e) => setTipFixed(e.target.value)}
                  className="pl-7 bg-white h-9"
                  placeholder="0.00"
                  data-testid="tip-popup-fixed-input"
                />
              </div>
            )}
          </div>
          <div className="flex gap-2 mt-1">
            <Button
              variant="outline"
              className="flex-1"
              onClick={handleSkip}
              disabled={isSavingTip}
              data-testid="tip-popup-skip"
            >
              {hasTipAlready ? "No Extra Tip" : "Keep Current"}
            </Button>
            <Button
              className="flex-1"
              onClick={handleSaveTip}
              disabled={isSavingTip}
              data-testid="tip-popup-save"
            >
              {isSavingTip ? "Saving..." : "Save Tip"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function LoadingState() {
  return (
    <div className="min-h-screen bg-slate-50 p-4 space-y-4">
      <Skeleton className="h-16 w-full rounded-xl bg-slate-200" />
      <Skeleton className="h-64 w-full rounded-3xl bg-slate-200" />
      <Skeleton className="h-24 w-full rounded-xl bg-slate-200" />
    </div>
  );
}

function ErrorState() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-8 text-center text-slate-500">
      <AlertCircle className="w-12 h-12 mb-4 text-red-400" />
      <h2 className="text-xl font-bold text-slate-900 mb-2">Something went wrong</h2>
      <p>We couldn't load that receipt. It might have been deleted.</p>
      <Button className="mt-6" onClick={() => window.location.href = '/'} data-testid="button-go-home">Go Home</Button>
    </div>
  );
}
