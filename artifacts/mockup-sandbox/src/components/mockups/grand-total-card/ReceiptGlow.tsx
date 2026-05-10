import { ChevronDown, Receipt } from "lucide-react";

export function ReceiptGlow() {
  const baseBeforeTip = 33807;
  const combinedTip = 5375;
  const grandTotal = 39182;
  const tipPctStr = "18";

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#f8faf9] p-6 font-['Plus_Jakarta_Sans']">
      <div className="w-full max-w-[420px]">
        <h2 className="font-bold text-[22px] text-slate-900 mb-3">Bill Summary</h2>
        <div className="px-4 pb-2.5 bg-[#f8faf9]">
          <div className="relative">
            {/* Soft green glow halo behind card */}
            <div
              className="absolute -inset-2 rounded-[28px] opacity-70 blur-2xl pointer-events-none"
              style={{
                background:
                  "radial-gradient(60% 80% at 80% 50%, rgba(16,185,129,0.28) 0%, transparent 70%)",
              }}
            />
            <div
              className="text-black overflow-hidden relative rounded-2xl"
              style={{
                background:
                  "linear-gradient(180deg, #ffffff 0%, #fafefb 100%)",
                border: "1px solid rgba(15,23,42,0.06)",
                boxShadow:
                  "0 10px 30px rgba(2,32,22,0.08), 0 2px 6px rgba(0,0,0,0.04), inset 0 1px 0 rgba(255,255,255,1)",
              }}
            >
              {/* Receipt corner triangle accent */}
              <div
                className="absolute top-0 right-0 w-14 h-14 pointer-events-none"
                style={{
                  background:
                    "linear-gradient(225deg, hsl(160, 84%, 38%) 0%, hsl(160, 70%, 30%) 100%)",
                  clipPath: "polygon(100% 0, 0 0, 100% 100%)",
                }}
              />
              <Receipt
                className="absolute top-1.5 right-1.5 w-3.5 h-3.5 text-white/90"
                strokeWidth={2.2}
              />

              <div className="flex justify-center pt-1.5 pb-0">
                <div className="w-8 h-0.5 rounded-full bg-emerald-700/15" />
              </div>

              <button
                className="w-full px-5 py-3 relative z-10 text-left"
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {/* Math row */}
                <div className="flex items-center gap-3 pb-2.5">
                  <div className="flex-1 min-w-0">
                    <div className="text-[9.5px] text-slate-400 font-bold tracking-[0.14em] uppercase">
                      Total
                    </div>
                    <div className="text-[14px] font-semibold text-slate-600 font-mono">
                      ${(baseBeforeTip / 100).toFixed(2)}
                    </div>
                  </div>
                  <div className="text-slate-300 text-[10px] font-bold pb-1">+</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="text-[9.5px] text-slate-400 font-bold tracking-[0.14em] uppercase">
                        Tip
                      </span>
                      <span className="text-[9px] font-bold text-amber-700 bg-amber-100 rounded-full px-1.5 py-[1px] leading-tight">
                        {tipPctStr}%
                      </span>
                    </div>
                    <div className="text-[14px] font-semibold text-amber-600 font-mono">
                      ${(combinedTip / 100).toFixed(2)}
                    </div>
                  </div>
                </div>

                {/* Dotted divider */}
                <div
                  className="h-px mb-2.5"
                  style={{
                    backgroundImage:
                      "radial-gradient(circle, rgba(16,185,129,0.35) 1px, transparent 1px)",
                    backgroundSize: "6px 1px",
                    backgroundRepeat: "repeat-x",
                  }}
                />

                {/* Grand total row */}
                <div className="flex items-baseline justify-between">
                  <div className="text-[10.5px] font-bold tracking-[0.16em] uppercase text-emerald-800/80">
                    Grand Total
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className="text-[14px] font-bold leading-none"
                      style={{ color: "hsl(160, 55%, 30%)" }}
                    >
                      $
                    </span>
                    <span
                      className="text-[28px] font-extrabold leading-none tracking-tight"
                      style={{
                        background:
                          "linear-gradient(135deg, hsl(160, 70%, 22%) 0%, hsl(160, 84%, 40%) 100%)",
                        WebkitBackgroundClip: "text",
                        WebkitTextFillColor: "transparent",
                        backgroundClip: "text",
                      }}
                    >
                      {(grandTotal / 100).toFixed(2)}
                    </span>
                    <ChevronDown className="h-4 w-4 text-emerald-800/40" />
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
