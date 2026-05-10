import { useState, useEffect } from "react";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { WifiOff, RefreshCw, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export function OfflineBanner() {
  const isOnline = useOnlineStatus();

  return (
    <AnimatePresence>
      {!isOnline && (
        <motion.div
          initial={{ opacity: 0, y: -40 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -40 }}
          transition={{ duration: 0.3 }}
          className="fixed top-0 left-0 right-0 z-[100] bg-amber-500 text-white px-4 py-2 flex items-center justify-center gap-2 text-sm font-medium shadow-lg"
          data-testid="offline-banner"
        >
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>You're offline — showing cached data</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function UpdatePrompt() {
  const [showUpdate, setShowUpdate] = useState(false);
  const [updateFn, setUpdateFn] = useState<(() => Promise<void>) | null>(null);

  useEffect(() => {
    const handleUpdate = (e: Event) => {
      const customEvent = e as CustomEvent;
      const { updateSW } = customEvent.detail;
      setUpdateFn(() => () => updateSW(true));
      setShowUpdate(true);
    };

    window.addEventListener("sw-update-available", handleUpdate);
    return () => window.removeEventListener("sw-update-available", handleUpdate);
  }, []);

  const handleRefresh = () => {
    if (updateFn) {
      updateFn();
    }
  };

  return (
    <AnimatePresence>
      {showUpdate && (
        <motion.div
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 50 }}
          transition={{ duration: 0.3 }}
          className="fixed bottom-20 left-4 right-4 z-[100] bg-emerald-700 text-white rounded-xl px-4 py-3 flex items-center justify-between gap-3 shadow-xl"
          data-testid="update-prompt"
        >
          <span className="text-sm font-medium">A new version is available</span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleRefresh}
              className="flex items-center gap-1.5 bg-white text-emerald-700 rounded-lg px-3 py-1.5 text-sm font-semibold hover:bg-emerald-50 transition-colors"
              data-testid="button-update-refresh"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
            <button
              onClick={() => setShowUpdate(false)}
              className="text-white/70 hover:text-white transition-colors p-1"
              data-testid="button-dismiss-update"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
