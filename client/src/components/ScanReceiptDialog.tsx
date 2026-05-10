import { useState, useRef, useEffect } from "react";
import { snapAutoGratPct } from "@shared/tip-utils";
import { createPortal } from "react-dom";
import { useLocation } from "wouter";
import { useCreateReceipt, useAddPerson } from "@/hooks/use-receipts";
import { markReceiptAsOwned, markMyPerson } from "@/lib/host-utils";
import { celebrateSuccess } from "@/lib/celebrate";
import { useQueryClient } from "@tanstack/react-query";
import { offlineAwareFetch } from "@/lib/queryClient";
import { api, buildUrl } from "@shared/routes";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Camera, Upload, Check, X, Trash2, Pencil, Plus, ScanLine } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { useNumericPrompt } from "@/components/NumericPromptDialog";

interface ScannedItem {
  name: string;
  price: number;
}

interface ScanResult {
  title: string;
  items: ScannedItem[];
  tax: number;
  serviceFee: number;
  autoGratuity: number;
  autoGratuityPercent: number;
}

export function ScanReceiptDialog() {
  const [open, setOpen] = useState(false);
  const [, setLocation] = useLocation();
  const [scanning, setScanning] = useState(false);
  const [creating, setCreating] = useState(false);
  const [zooming, setZooming] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [nameConfirmed, setNameConfirmed] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [originalImageBase64, setOriginalImageBase64] = useState<string | null>(null);
  const [croppedImageBase64, setCroppedImageBase64] = useState<string | null>(null);
  const [croppedPreviewUrl, setCroppedPreviewUrl] = useState<string | null>(null);
  const [cropBox, setCropBox] = useState({ x: 10, y: 10, w: 80, h: 80 });
  const [imgLayout, setImgLayout] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const cropDragRef = useRef<{
    type: "move" | "tl" | "tr" | "bl" | "br" | null;
    startTouchX: number;
    startTouchY: number;
    startCrop: { x: number; y: number; w: number; h: number };
  }>({ type: null, startTouchX: 0, startTouchY: 0, startCrop: { x: 10, y: 10, w: 80, h: 80 } });
  const cropRef = useRef({ x: 10, y: 10, w: 80, h: 80 });
  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const createReceipt = useCreateReceipt();
  const addPerson = useAddPerson();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { prompt: numericPrompt, dialog: numericPromptDialog } = useNumericPrompt();
  const [hostName, setHostName] = useState("");

  useEffect(() => { cropRef.current = cropBox; }, [cropBox]);

  const updateImgLayout = () => {
    const container = containerRef.current;
    const img = imgRef.current;
    if (!container || !img) return;
    const cw = container.clientWidth;
    const ch = container.clientHeight;
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    if (!nw || !nh) return;
    const scale = Math.min(cw / nw, ch / nh);
    const dw = nw * scale;
    const dh = nh * scale;
    setImgLayout({ x: (cw - dw) / 2, y: (ch - dh) / 2, w: dw, h: dh });
  };

  useEffect(() => {
    if (!zooming) return;
    const handleResize = () => updateImgLayout();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [zooming]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setPreviewUrl(URL.createObjectURL(file));
    setCroppedImageBase64(null);
    setZooming(true);
    setCropBox({ x: 10, y: 10, w: 80, h: 80 });
    setImgLayout(null);

    const reader = new FileReader();
    reader.onload = () => {
      setOriginalImageBase64(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleScanZoomed = async () => {
    if (!previewUrl || !containerRef.current || !imgLayout) return;

    const currentCrop = { ...cropRef.current };

    setScanning(true);
    setZooming(false);

    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = reject;
        img.src = previewUrl;
      });

      const cropPxX = imgLayout.x + (currentCrop.x / 100) * imgLayout.w;
      const cropPxY = imgLayout.y + (currentCrop.y / 100) * imgLayout.h;
      const cropPxW = (currentCrop.w / 100) * imgLayout.w;
      const cropPxH = (currentCrop.h / 100) * imgLayout.h;

      const scaleX = img.naturalWidth / imgLayout.w;
      const scaleY = img.naturalHeight / imgLayout.h;

      const sx = Math.max(0, Math.round((cropPxX - imgLayout.x) * scaleX));
      const sy = Math.max(0, Math.round((cropPxY - imgLayout.y) * scaleY));
      const sw = Math.min(Math.round(cropPxW * scaleX), img.naturalWidth - sx);
      const sh = Math.min(Math.round(cropPxH * scaleY), img.naturalHeight - sy);

      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, sw);
      canvas.height = Math.max(1, sh);
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

      const cleanCroppedData = canvas.toDataURL("image/jpeg", 0.92);
      setCroppedImageBase64(cleanCroppedData);

      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = pixels.data;
      const contrast = 1.15;
      const intercept = 128 * (1 - contrast);
      for (let i = 0; i < d.length; i += 4) {
        d[i]     = Math.min(255, Math.max(0, d[i] * contrast + intercept));
        d[i + 1] = Math.min(255, Math.max(0, d[i + 1] * contrast + intercept));
        d[i + 2] = Math.min(255, Math.max(0, d[i + 2] * contrast + intercept));
      }
      ctx.putImageData(pixels, 0, 0);

      const MAX_DIM = 2048;
      let sendCanvas = canvas;
      if (canvas.width > MAX_DIM || canvas.height > MAX_DIM) {
        const ratio = Math.min(MAX_DIM / canvas.width, MAX_DIM / canvas.height);
        const resized = document.createElement("canvas");
        resized.width = Math.round(canvas.width * ratio);
        resized.height = Math.round(canvas.height * ratio);
        const rctx = resized.getContext("2d")!;
        rctx.drawImage(canvas, 0, 0, resized.width, resized.height);
        sendCanvas = resized;
      }

      const imageData = sendCanvas.toDataURL("image/jpeg", 0.85);
      setCroppedPreviewUrl(imageData);

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 120000);
      const res = await offlineAwareFetch("/api/scan-receipt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: imageData }),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Scan failed");
      }

      const result: ScanResult = await res.json();
      setScanResult(result);
    } catch (err: any) {
      let description = err.message || "Could not read the receipt. Try a clearer photo.";
      if (err.name === "AbortError") {
        description = "The scan timed out. Try cropping to just the receipt or using a smaller image.";
      } else if (description === "Load failed" || description === "Failed to fetch") {
        description = "Connection lost during upload. Check your internet and try again with a smaller or cropped image.";
      }
      toast({
        title: "Scan failed",
        description,
        variant: "destructive",
      });
      resetState();
    } finally {
      setScanning(false);
    }
  };

  const addItemToReceipt = async (receiptId: number, item: ScannedItem) => {
    const url = buildUrl(api.items.create.path, { receiptId });
    const res = await offlineAwareFetch(url, {
      method: api.items.create.method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: item.name, price: item.price }),
    });
    if (!res.ok) {
      throw new Error(`Failed to add item: ${item.name}`);
    }
    return res.json();
  };

  const handleConfirm = async () => {
    if (!scanResult) return;
    setCreating(true);

    try {
      const receipt = await new Promise<any>((resolve, reject) => {
        createReceipt.mutate(
          {
            title: scanResult.title,
            tax: scanResult.tax,
            serviceFee: scanResult.serviceFee,
            autoGratuity: scanResult.autoGratuity,
          },
          {
            onSuccess: resolve,
            onError: reject,
          }
        );
      });

      markReceiptAsOwned(receipt.id, receipt.hostToken);

      const imageToUpload = croppedImageBase64 || originalImageBase64;
      if (imageToUpload) {
        try {
          const uploadRes = await offlineAwareFetch("/api/receipt-image/upload", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ imageBase64: imageToUpload, receiptId: receipt.id }),
          });
          if (!uploadRes.ok) {
            console.warn("Receipt image upload failed, continuing without image");
          }
        } catch (uploadErr) {
          console.warn("Receipt image upload error:", uploadErr);
        }
      }

      const errors: string[] = [];
      for (const item of scanResult.items) {
        try {
          await addItemToReceipt(receipt.id, item);
        } catch {
          errors.push(item.name);
        }
      }

      const name = hostName.trim() || "Host";
      const tipPct = scanResult.autoGratuity > 0 ? 0 : 15;
      let hostFailed = false;
      try {
        const personData = await new Promise<any>((resolve, reject) => {
          addPerson.mutate(
            { receiptId: receipt.id, name, tipPercentage: tipPct, tipFixedAmount: 0, tipMode: "percentage", paidStatus: true, claimed: true },
            { onSuccess: resolve, onError: reject }
          );
        });
        markMyPerson(receipt.id, personData.id);
      } catch (err) {
        console.error("Failed to add host person:", err);
        hostFailed = true;
      }

      queryClient.invalidateQueries({ queryKey: [api.receipts.get.path, receipt.id] });

      if (errors.length > 0 || hostFailed) {
        const parts: string[] = [];
        if (errors.length > 0) parts.push(`Could not add items: ${errors.join(", ")}`);
        if (hostFailed) parts.push("Could not add you as host — add yourself manually on the People tab");
        toast({
          title: "Some items failed",
          description: `${parts.join(". ")}. You can fix this manually.`,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Receipt scanned",
          description: `${scanResult.items.length} items added from "${scanResult.title}"`,
        });
        celebrateSuccess();
      }
      
      setOpen(false);
      resetState();
      setLocation(`/receipt/${receipt.id}/guests`);
    } catch {
      toast({
        title: "Error",
        description: "Failed to create receipt from scan.",
        variant: "destructive",
      });
    } finally {
      setCreating(false);
    }
  };

  const resetState = () => {
    setScanResult(null);
    setPreviewUrl(null);
    setOriginalImageBase64(null);
    setCroppedImageBase64(null);
    setCroppedPreviewUrl(null);
    setScanning(false);
    setCreating(false);
    setZooming(false);
    setHostName("");
    setNameConfirmed(false);
    setCropBox({ x: 10, y: 10, w: 80, h: 80 });
    setImgLayout(null);
  };

  const dialogTitle = scanResult && !nameConfirmed
    ? "What's Your Name?"
    : scanResult
      ? "Review Scanned Items"
      : "Scan Receipt";

  const dialogDescription = scanResult && !nameConfirmed
    ? "Enter your name so we know who's hosting this receipt."
    : scanResult
      ? "Check the items below and confirm to create the receipt."
      : "Take a photo of your receipt or upload an image.";

  const hasContent = scanResult || scanning || zooming || previewUrl;

  const showReviewFullscreen = scanResult && nameConfirmed;
  const showCropFullscreen = zooming && previewUrl;
  const showScanningFullscreen = scanning && (croppedPreviewUrl || previewUrl);

  const scanningOverlay = showScanningFullscreen ? createPortal(
    <div className="fixed inset-0 z-50 bg-black flex flex-col" style={{ width: '100vw', height: '100vh', maxWidth: '100vw', boxSizing: 'border-box', overflow: 'hidden', touchAction: 'none' }}>
      <div className="shrink-0 flex items-center justify-between px-4 pt-3 pb-2" style={{ paddingTop: 'max(env(safe-area-inset-top), 12px)' }}>
        <button
          type="button"
          className="flex items-center gap-1.5 text-white/80 hover:text-white transition-colors"
          onClick={() => { resetState(); setOpen(false); }}
          data-testid="button-scanning-cancel"
        >
          <X className="h-5 w-5" />
          <span className="text-sm font-medium">Cancel</span>
        </button>
        <p className="text-white text-sm font-semibold">Scanning</p>
        <div className="w-16" />
      </div>
      <div className="flex-1 min-h-0 flex flex-col items-center justify-center px-4 gap-4">
        <img
          src={croppedPreviewUrl || previewUrl!}
          alt="Receipt preview"
          className="object-contain max-w-full rounded-lg"
          style={{ maxHeight: "calc(100vh - 180px)" }}
          data-testid="img-scanning-preview"
        />
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-6 w-6 animate-spin text-white" />
          <p className="text-white/80 font-medium text-sm">Reading your receipt...</p>
          <p className="text-xs text-white/50">This usually takes 5-10 seconds</p>
        </div>
      </div>
    </div>,
    document.body
  ) : null;

  const reviewOverlay = showReviewFullscreen ? createPortal(
    <div className="fixed inset-0 z-50 bg-background flex flex-col" style={{ width: '100vw', height: '100vh', maxWidth: '100vw', boxSizing: 'border-box', overflow: 'hidden', touchAction: 'none' }}>
      {renderReviewHeader()}
      {renderReviewItems()}
      {renderReviewFooter()}
      {numericPromptDialog}
    </div>,
    document.body
  ) : null;

  const handleCropTouch = (type: "move" | "tl" | "tr" | "bl" | "br", e: React.TouchEvent | React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const d = cropDragRef.current;
    d.type = type;
    d.startCrop = { ...cropRef.current };
    const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
    const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;
    d.startTouchX = clientX;
    d.startTouchY = clientY;

    const onMove = (ev: TouchEvent | MouseEvent) => {
      ev.preventDefault();
      const cx = "touches" in ev ? (ev as TouchEvent).touches[0].clientX : (ev as MouseEvent).clientX;
      const cy = "touches" in ev ? (ev as TouchEvent).touches[0].clientY : (ev as MouseEvent).clientY;
      if (!imgLayout) return;
      const dx = ((cx - d.startTouchX) / imgLayout.w) * 100;
      const dy = ((cy - d.startTouchY) / imgLayout.h) * 100;
      const s = d.startCrop;
      const minSize = 15;

      if (d.type === "move") {
        const nx = Math.max(0, Math.min(100 - s.w, s.x + dx));
        const ny = Math.max(0, Math.min(100 - s.h, s.y + dy));
        setCropBox({ ...s, x: nx, y: ny });
      } else if (d.type === "tl") {
        const nx = Math.max(0, Math.min(s.x + s.w - minSize, s.x + dx));
        const ny = Math.max(0, Math.min(s.y + s.h - minSize, s.y + dy));
        setCropBox({ x: nx, y: ny, w: s.w + (s.x - nx), h: s.h + (s.y - ny) });
      } else if (d.type === "tr") {
        const nw = Math.max(minSize, Math.min(100 - s.x, s.w + dx));
        const ny = Math.max(0, Math.min(s.y + s.h - minSize, s.y + dy));
        setCropBox({ x: s.x, y: ny, w: nw, h: s.h + (s.y - ny) });
      } else if (d.type === "bl") {
        const nx = Math.max(0, Math.min(s.x + s.w - minSize, s.x + dx));
        const nh = Math.max(minSize, Math.min(100 - s.y, s.h + dy));
        setCropBox({ x: nx, y: s.y, w: s.w + (s.x - nx), h: nh });
      } else if (d.type === "br") {
        const nw = Math.max(minSize, Math.min(100 - s.x, s.w + dx));
        const nh = Math.max(minSize, Math.min(100 - s.y, s.h + dy));
        setCropBox({ x: s.x, y: s.y, w: nw, h: nh });
      }
    };

    const onEnd = () => {
      d.type = null;
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onEnd);
      document.removeEventListener("touchcancel", onEnd);
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onEnd);
    };

    document.addEventListener("touchmove", onMove, { passive: false });
    document.addEventListener("touchend", onEnd);
    document.addEventListener("touchcancel", onEnd);
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onEnd);
  };

  const renderCropOverlay = () => {
    if (!imgLayout) return null;
    const cx = imgLayout.x + (cropBox.x / 100) * imgLayout.w;
    const cy = imgLayout.y + (cropBox.y / 100) * imgLayout.h;
    const cw = (cropBox.w / 100) * imgLayout.w;
    const ch = (cropBox.h / 100) * imgLayout.h;
    const containerW = containerRef.current?.clientWidth || 0;
    const containerH = containerRef.current?.clientHeight || 0;
    const handleHitArea = 40;
    const halfHit = handleHitArea / 2;
    const cornerLen = 24;
    const cornerThick = 4;

    return (
      <div className="absolute inset-0" style={{ pointerEvents: "none" }}>
        <svg className="absolute inset-0 w-full h-full" style={{ pointerEvents: "none" }}>
          <defs>
            <mask id="cropMask">
              <rect x="0" y="0" width={containerW} height={containerH} fill="white" />
              <rect x={cx} y={cy} width={cw} height={ch} fill="black" />
            </mask>
          </defs>
          <rect x="0" y="0" width={containerW} height={containerH} fill="rgba(0,0,0,0.6)" mask="url(#cropMask)" />
        </svg>

        <div
          style={{ position: "absolute", left: cx, top: cy, width: cw, height: ch, pointerEvents: "auto", touchAction: "none" }}
          className="border border-white/50"
          data-testid="crop-rectangle"
          onTouchStart={(e) => handleCropTouch("move", e)}
          onMouseDown={(e) => handleCropTouch("move", e)}
        >
          <div style={{ position: "absolute", top: "33.3%", left: 0, right: 0, height: 1, background: "rgba(255,255,255,0.3)" }} />
          <div style={{ position: "absolute", top: "66.6%", left: 0, right: 0, height: 1, background: "rgba(255,255,255,0.3)" }} />
          <div style={{ position: "absolute", left: "33.3%", top: 0, bottom: 0, width: 1, background: "rgba(255,255,255,0.3)" }} />
          <div style={{ position: "absolute", left: "66.6%", top: 0, bottom: 0, width: 1, background: "rgba(255,255,255,0.3)" }} />
        </div>

        <div style={{ position: "absolute", left: cx - cornerThick, top: cy - cornerThick, width: cornerLen + cornerThick, height: cornerThick, background: "white" }} />
        <div style={{ position: "absolute", left: cx - cornerThick, top: cy - cornerThick, width: cornerThick, height: cornerLen + cornerThick, background: "white" }} />
        <div
          style={{ position: "absolute", left: cx - halfHit, top: cy - halfHit, width: handleHitArea, height: handleHitArea, pointerEvents: "auto", touchAction: "none" }}
          data-testid="crop-handle-tl"
          onTouchStart={(e) => handleCropTouch("tl", e)}
          onMouseDown={(e) => handleCropTouch("tl", e)}
        />

        <div style={{ position: "absolute", left: cx + cw - cornerLen, top: cy - cornerThick, width: cornerLen + cornerThick, height: cornerThick, background: "white" }} />
        <div style={{ position: "absolute", left: cx + cw, top: cy - cornerThick, width: cornerThick, height: cornerLen + cornerThick, background: "white" }} />
        <div
          style={{ position: "absolute", left: cx + cw - halfHit, top: cy - halfHit, width: handleHitArea, height: handleHitArea, pointerEvents: "auto", touchAction: "none" }}
          data-testid="crop-handle-tr"
          onTouchStart={(e) => handleCropTouch("tr", e)}
          onMouseDown={(e) => handleCropTouch("tr", e)}
        />

        <div style={{ position: "absolute", left: cx - cornerThick, top: cy + ch, width: cornerLen + cornerThick, height: cornerThick, background: "white" }} />
        <div style={{ position: "absolute", left: cx - cornerThick, top: cy + ch - cornerLen, width: cornerThick, height: cornerLen + cornerThick, background: "white" }} />
        <div
          style={{ position: "absolute", left: cx - halfHit, top: cy + ch - halfHit, width: handleHitArea, height: handleHitArea, pointerEvents: "auto", touchAction: "none" }}
          data-testid="crop-handle-bl"
          onTouchStart={(e) => handleCropTouch("bl", e)}
          onMouseDown={(e) => handleCropTouch("bl", e)}
        />

        <div style={{ position: "absolute", left: cx + cw - cornerLen, top: cy + ch, width: cornerLen + cornerThick, height: cornerThick, background: "white" }} />
        <div style={{ position: "absolute", left: cx + cw, top: cy + ch - cornerLen, width: cornerThick, height: cornerLen + cornerThick, background: "white" }} />
        <div
          style={{ position: "absolute", left: cx + cw - halfHit, top: cy + ch - halfHit, width: handleHitArea, height: handleHitArea, pointerEvents: "auto", touchAction: "none" }}
          data-testid="crop-handle-br"
          onTouchStart={(e) => handleCropTouch("br", e)}
          onMouseDown={(e) => handleCropTouch("br", e)}
        />
      </div>
    );
  };

  const cropOverlay = showCropFullscreen ? createPortal(
    <div className="fixed inset-0 z-50 bg-black flex flex-col" style={{ width: '100vw', height: '100vh', maxWidth: '100vw', boxSizing: 'border-box', overflow: 'hidden', touchAction: 'none' }}>
      <div className="shrink-0 flex items-center justify-between px-4 pt-3 pb-2" style={{ paddingTop: 'max(env(safe-area-inset-top), 12px)' }}>
        <button
          type="button"
          className="flex items-center gap-1.5 text-white/80 hover:text-white transition-colors"
          onClick={() => { setZooming(false); setPreviewUrl(null); setCropBox({ x: 10, y: 10, w: 80, h: 80 }); setImgLayout(null); }}
          data-testid="button-crop-cancel"
        >
          <X className="h-5 w-5" />
          <span className="text-sm font-medium">Cancel</span>
        </button>
        <div className="text-center">
          <p className="text-white text-sm font-semibold">Crop Receipt</p>
          <p className="text-white/50 text-[11px]">Drag corners to crop</p>
        </div>
        <button
          type="button"
          className="flex items-center gap-1.5 text-white/60 hover:text-white transition-colors"
          onClick={() => setCropBox({ x: 0, y: 0, w: 100, h: 100 })}
          data-testid="button-crop-reset"
        >
          <span className="text-sm font-medium">Reset</span>
        </button>
      </div>

      <div
        ref={containerRef}
        className="flex-1 relative w-full overflow-hidden select-none"
        style={{ WebkitUserSelect: "none", WebkitTouchCallout: "none" }}
      >
        <img
          ref={imgRef}
          src={previewUrl}
          alt="Receipt preview"
          className="absolute pointer-events-none"
          style={{
            top: "50%",
            left: "50%",
            maxWidth: "100%",
            maxHeight: "100%",
            objectFit: "contain",
            transform: "translate(-50%, -50%)",
          }}
          draggable={false}
          onLoad={updateImgLayout}
        />
        {renderCropOverlay()}
      </div>

      <div className="shrink-0 px-4 pb-4 pt-3" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 16px)' }}>
        <button
          className={cn("w-full py-3.5 rounded-2xl bg-primary text-primary-foreground font-semibold text-base flex items-center justify-center gap-2 active:opacity-90 transition-opacity", !imgLayout && "opacity-50")}
          onClick={handleScanZoomed}
          disabled={!imgLayout}
          data-testid="button-scan-zoomed"
        >
          <ScanLine className="h-5 w-5" />
          Scan Receipt
        </button>
      </div>
    </div>,
    document.body
  ) : null;

  return (
    <>
      {scanningOverlay}
      {reviewOverlay}
      {cropOverlay}
      <Dialog open={open && !showReviewFullscreen && !showCropFullscreen && !showScanningFullscreen} onOpenChange={(v) => {
        if (!v && hasContent) return;
        setOpen(v);
        if (!v) resetState();
      }} modal>
      <DialogTrigger asChild>
        <Button size="lg" className="w-full bg-primary text-primary-foreground font-bold text-lg shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all-200" data-testid="button-scan-receipt">
          <ScanLine className="mr-2 h-5 w-5" />
          Scan Receipt
        </Button>
      </DialogTrigger>
      <DialogContent
        className="sm:max-w-[440px] max-h-[85vh] overflow-y-auto"
        onInteractOutside={(e) => { if (hasContent) e.preventDefault(); }}
      >
        {hasContent && (
          <button
            type="button"
            className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none z-10"
            onClick={() => { resetState(); setOpen(false); }}
            data-testid="button-close-scan-dialog-inner"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        <DialogHeader>
          <DialogTitle className="font-bold font-display text-2xl">
            {dialogTitle}
          </DialogTitle>
          <DialogDescription>
            {dialogDescription}
          </DialogDescription>
        </DialogHeader>

        {!scanResult && !scanning && !zooming && (
          <div className="grid gap-4 py-4">
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={handleFileChange}
              data-testid="input-camera-capture"
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
              data-testid="input-file-upload"
            />
            <Button
              size="lg"
              className="w-full"
              onClick={() => cameraInputRef.current?.click()}
              data-testid="button-take-photo"
            >
              <Camera className="mr-3 h-5 w-5" />
              Take Photo
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="w-full"
              onClick={() => fileInputRef.current?.click()}
              data-testid="button-upload-photo"
            >
              <Upload className="mr-3 h-5 w-5" />
              Upload from Gallery
            </Button>
          </div>
        )}


        {scanResult && !nameConfirmed && (
          <div className="flex flex-col gap-3 py-2">
            <Label className="text-base font-medium">Your Name</Label>
            <div className="flex gap-2">
              <Input
                placeholder="e.g. Alex"
                className="rounded-xl flex-1"
                value={hostName}
                onChange={(e) => setHostName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && hostName.trim()) setNameConfirmed(true);
                }}
                data-testid="input-scan-host-name"
              />
              <Button
                disabled={!hostName.trim()}
                onClick={() => setNameConfirmed(true)}
                data-testid="button-confirm-name"
              >
                Go
              </Button>
            </div>
          </div>
        )}

      </DialogContent>
    </Dialog>
    </>
  );

  function renderReviewHeader() {
    if (!scanResult) return null;
    return (
      <div className="shrink-0 px-4 pt-3 pb-2 border-b bg-background">
        <div className="max-w-md mx-auto w-full">
          <div className="flex items-center justify-between mb-1">
            <div>
              <h2 className="text-lg font-bold font-display">{dialogTitle}</h2>
              <p className="text-xs text-muted-foreground">{dialogDescription}</p>
            </div>
            <button
              type="button"
              className="rounded-sm opacity-70 hover:opacity-100 p-1 shrink-0"
              onClick={() => { resetState(); setOpen(false); }}
              data-testid="button-close-scan-dialog"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="bg-muted/50 rounded-lg px-3 py-1.5 mt-1">
            <p className="text-[10px] text-muted-foreground font-medium">Restaurant</p>
            <p
              className="text-sm font-bold cursor-text underline underline-offset-2 decoration-dotted decoration-slate-300"
              onClick={() => {
                const result = window.prompt("Edit restaurant name", scanResult.title);
                if (result !== null && result.trim()) {
                  setScanResult({ ...scanResult, title: result.trim() });
                }
              }}
              data-testid="input-scanned-title"
            >
              {scanResult.title}
            </p>
          </div>
          <div className="flex items-center justify-between mt-2">
            <p className="text-sm font-bold text-muted-foreground uppercase tracking-wider">
              Items ({scanResult.items.length})
            </p>
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <Pencil className="w-3 h-3 text-gray-500" /> Tap item to edit
            </p>
          </div>
        </div>
      </div>
    );
  }

  function renderReviewItems() {
    if (!scanResult) return null;
    return (
      <div className="flex-1 overflow-y-auto overflow-x-hidden px-4" style={{ WebkitOverflowScrolling: 'touch', minHeight: 0, touchAction: 'pan-y', overscrollBehavior: 'contain' }}>
        <div className="max-w-md mx-auto w-full py-2">
          <div className="divide-y rounded-xl border overflow-hidden">
            {scanResult.items.map((item, i) => (
              <div key={i} className="flex items-center gap-1 p-2 bg-card" data-testid={`scanned-item-${i}`}>
                <span
                  className="flex-1 min-w-0 text-sm font-medium p-1 cursor-text underline underline-offset-2 decoration-dotted decoration-slate-300 truncate"
                  onClick={() => {
                    const result = window.prompt("Edit item name", item.name);
                    if (result !== null && result.trim()) {
                      const updated = [...scanResult.items];
                      updated[i] = { ...updated[i], name: result.trim() };
                      setScanResult({ ...scanResult, items: updated });
                    }
                  }}
                  data-testid={`input-scanned-item-name-${i}`}
                >
                  {item.name}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <span
                    className={cn("text-sm font-bold text-right p-1 cursor-text underline underline-offset-2 decoration-dotted decoration-slate-300", item.price < 0 ? "text-red-500" : "text-foreground")}
                    onClick={async () => {
                      const current = (item.price / 100).toFixed(2);
                      const result = await numericPrompt(`Edit price ($)`, current);
                      if (result !== null) {
                        const dollars = parseFloat(result);
                        if (!isNaN(dollars)) {
                          const cents = Math.round(dollars * 100);
                          const updated = [...scanResult.items];
                          updated[i] = { ...updated[i], price: cents };
                          setScanResult({ ...scanResult, items: updated });
                        }
                      }
                    }}
                    data-testid={`input-scanned-item-price-${i}`}
                  >
                    {item.price < 0 ? `-$${(Math.abs(item.price) / 100).toFixed(2)}` : `$${(item.price / 100).toFixed(2)}`}
                  </span>
                  <button
                    type="button"
                    className="p-1 text-red-500 transition-colors"
                    onClick={() => {
                      if (!confirm(`Delete "${item.name}"?`)) return;
                      const updated = scanResult.items.filter((_, idx) => idx !== i);
                      setScanResult({ ...scanResult, items: updated });
                    }}
                    data-testid={`button-remove-scanned-item-${i}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="w-full flex items-center justify-center gap-2 py-2 mt-2 rounded-xl border-2 border-dashed border-slate-300 text-sm font-medium text-slate-500 hover:border-primary hover:text-primary hover:bg-primary/5 transition-all"
            onClick={async () => {
              const name = window.prompt("Item name");
              if (name === null || !name.trim()) return;
              const priceStr = await numericPrompt("Price ($)", "0.00");
              if (priceStr === null) return;
              const price = parseFloat(priceStr);
              if (isNaN(price)) return;
              setScanResult({
                ...scanResult,
                items: [...scanResult.items, { name: name.trim(), price: Math.round(price * 100) }],
              });
            }}
            data-testid="button-add-scanned-item"
          >
            <Plus className="w-4 h-4" />
            Add Item
          </button>
        </div>
      </div>
    );
  }

  function renderReviewFooter() {
    if (!scanResult) return null;
    return (
      <div className="shrink-0 border-t bg-background px-4 pt-2 pb-4">
        <div className="max-w-md mx-auto w-full space-y-2">
          <div className={cn("grid gap-3", scanResult.autoGratuity > 0 ? "grid-cols-3" : "grid-cols-2")}>
            <div
              className="space-y-0.5 cursor-text"
              onClick={async () => {
                const current = (scanResult.tax / 100).toFixed(2);
                const result = await numericPrompt("Edit tax ($)", current);
                if (result !== null) {
                  const dollars = parseFloat(result);
                  if (!isNaN(dollars) && dollars >= 0) {
                    setScanResult({ ...scanResult, tax: Math.round(dollars * 100) });
                  }
                }
              }}
              data-testid="input-scanned-tax"
            >
              <p className="text-[10px] text-muted-foreground">Tax</p>
              <p className="text-sm font-bold underline underline-offset-2 decoration-dotted decoration-slate-300">$ {(scanResult.tax / 100).toFixed(2)}</p>
            </div>
            <div
              className="space-y-0.5 cursor-text"
              onClick={async () => {
                const current = (scanResult.serviceFee / 100).toFixed(2);
                const result = await numericPrompt("Edit service fee ($)", current);
                if (result !== null) {
                  const dollars = parseFloat(result);
                  if (!isNaN(dollars) && dollars >= 0) {
                    const newFee = Math.round(dollars * 100);
                    const itemSum = scanResult.items.reduce((sum, item) => sum + item.price, 0);
                    const autoGrat = scanResult.autoGratuity || 0;
                    setScanResult({
                      ...scanResult,
                      serviceFee: newFee,
                      autoGratuityPercent: snapAutoGratPct(autoGrat, itemSum, newFee, scanResult.tax || 0),
                    });
                  }
                }
              }}
              data-testid="input-scanned-fee"
            >
              <p className="text-[10px] text-muted-foreground">Service Fee</p>
              <p className="text-sm font-bold underline underline-offset-2 decoration-dotted decoration-slate-300">$ {(scanResult.serviceFee / 100).toFixed(2)}</p>
            </div>
            {scanResult.autoGratuity > 0 && (
              <div
                className="space-y-0.5 cursor-text"
                onClick={async () => {
                  const current = (scanResult.autoGratuity / 100).toFixed(2);
                  const result = await numericPrompt("Edit included tip ($)", current);
                  if (result !== null) {
                    const dollars = parseFloat(result);
                    if (!isNaN(dollars) && dollars >= 0) {
                      const newAutoGrat = Math.round(dollars * 100);
                      const itemSum = scanResult.items.reduce((sum, item) => sum + item.price, 0);
                      setScanResult({
                        ...scanResult,
                        autoGratuity: newAutoGrat,
                        autoGratuityPercent: snapAutoGratPct(newAutoGrat, itemSum, scanResult.serviceFee || 0, scanResult.tax || 0),
                      });
                    }
                  }
                }}
                data-testid="input-scanned-auto-grat"
              >
                <p className="text-[10px] text-muted-foreground">Tip (included)</p>
                <p className="text-sm font-bold underline underline-offset-2 decoration-dotted decoration-slate-300">$ {(scanResult.autoGratuity / 100).toFixed(2)}</p>
                <p className="text-[9px] text-emerald-600 font-medium">= {scanResult.autoGratuityPercent}% tip</p>
              </div>
            )}
          </div>

          <div className="bg-slate-900 rounded-xl px-3 py-2 space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Subtotal</span>
              <span className="text-slate-300 font-medium" data-testid="text-scanned-subtotal">
                ${(scanResult.items.reduce((sum, item) => sum + item.price, 0) / 100).toFixed(2)}
              </span>
            </div>
            <div className="border-t border-slate-700 pt-1 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">Total</span>
              <span className="text-lg font-bold text-white" data-testid="text-scanned-total">
                ${((scanResult.items.reduce((sum, item) => sum + item.price, 0) + scanResult.tax + scanResult.serviceFee + scanResult.autoGratuity) / 100).toFixed(2)}
              </span>
            </div>
          </div>

          <div className="flex gap-3">
            <Button
              variant="outline"
              className="flex-1"
              onClick={resetState}
              disabled={creating}
              data-testid="button-retry-scan"
            >
              <X className="mr-2 h-4 w-4" />
              Retry
            </Button>
            <Button
              className="flex-1"
              onClick={handleConfirm}
              disabled={creating || !hostName.trim()}
              data-testid="button-confirm-scan"
            >
              {creating ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Check className="mr-2 h-4 w-4" />
              )}
              {creating ? "Creating..." : "Looks Good!"}
            </Button>
          </div>
        </div>
      </div>
    );
  }
}
