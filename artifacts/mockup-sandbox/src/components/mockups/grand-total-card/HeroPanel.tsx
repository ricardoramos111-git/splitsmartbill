import { ChevronDown, Plus, Equal } from "lucide-react";

export function HeroPanel() {
  const baseBeforeTip = 33807;
  const combinedTip = 5375;
  const grandTotal = 39182;
  const tipPctStr = "18";

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#f8faf9] p-6 font-['Plus_Jakarta_Sans']">
      <div className="w-full max-w-[420px]">
        <h2 className="font-bold text-[22px] text-slate-900 mb-3">Bill Summary</h2>
        <div className="px-4 pb-2.5 bg-[#f8faf9]">
          <div
            className="text-black overflow-hidden relative rounded-2xl"
            style={{
              background:
                "radial-gradient(120% 120% at 100% 100%, rgba(16,185,129,0.10) 0%, rgba(255,255,255,0.97) 55%, rgba(252,253,252,0.95) 100%)",
              border: "1px solid rgba(16,185,129,0.18)",
              boxShadow:
                "0 8px 24px rgba(16,185,129,0.10), 0 2px 6px rgba(0,0,0,0.04), inset 0 1px 0 rgba(255,255,255,0.9)",
            }}
          >
            {/* Tapered left accent */}
            <div
              className="absolute left-0 top-1.5 w-[4px] rounded-full"
              style={{
                bottom: "10%",
                background:
                  "linear-gradient(to bottom, hsl(160, 84%, 45%), hsl(160, 84%, 38%) 60%, transparent 100%)",
              }}
            />
            <div className="flex justify-center pt-1.5 pb-0">
              <div className="w-8 h-0.5 rounded-full bg-black/10" />
            </div>

            <button className="w-full px-3 py-3 pl-4 relative z-10 text-left">
              <div
                style={{ fontVariantNumeric: "tabular-nums" }}
                className="flex items-stretch gap-2"
              >
                {/* Left: Total */}
                <div className="flex-1 min-w-0 py-1">
                  <div className="text-[9.5px] text-slate-400 font-semibold tracking-[0.12em] uppercase mb-1">
                    Total
                  </div>
                  <div className="text-[15px] font-semibold text-slate-600">
                    ${(baseBeforeTip / 100).toFixed(2)}
                  </div>
                </div>

                {/* + chip */}
                <div className="flex items-center">
                  <div className="w-4 h-4 rounded-full bg-slate-100 flex items-center justify-center">
                    <Plus className="w-2.5 h-2.5 text-slate-400" strokeWidth={2.5} />
                  </div>
                </div>

                {/* Tip */}
                <div className="flex-1 min-w-0 py-1">
                  <div className="mb-1 flex items-center gap-1">
                    <span className="text-[9.5px] text-slate-400 font-semibold tracking-[0.12em] uppercase">
                      Tip
                    </span>
                    <span className="text-[9px] font-bold text-amber-700 bg-amber-100/80 rounded-full px-1.5 py-[1px] leading-tight">
                      {tipPctStr}%
                    </span>
                  </div>
                  <div className="text-[15px] font-semibold text-amber-600">
                    ${(combinedTip / 100).toFixed(2)}
                  </div>
                </div>

                {/* = chip */}
                <div className="flex items-center">
                  <div className="w-4 h-4 rounded-full bg-emerald-100/70 flex items-center justify-center">
                    <Equal className="w-2.5 h-2.5 text-emerald-700" strokeWidth={2.5} />
                  </div>
                </div>

                {/* Grand total hero panel */}
                <div
                  className="flex-none rounded-xl px-3 py-1.5 relative"
                  style={{
                    background:
                      "linear-gradient(135deg, rgba(16,185,129,0.16) 0%, rgba(5,150,105,0.10) 100%)",
                    border: "1px solid rgba(16,185,129,0.22)",
                    boxShadow:
                      "inset 0 1px 0 rgba(255,255,255,0.7), 0 1px 2px rgba(16,185,129,0.10)",
                  }}
                >
                  <div className="text-[9.5px] font-bold tracking-[0.12em] uppercase mb-0.5 text-emerald-800/70">
                    Grand Total
                  </div>
                  <div className="flex items-center gap-1">
                    <span
                      className="text-[24px] font-extrabold leading-none"
                      style={{
                        background:
                          "linear-gradient(135deg, hsl(160, 70%, 26%) 0%, hsl(160, 84%, 38%) 100%)",
                        WebkitBackgroundClip: "text",
                        WebkitTextFillColor: "transparent",
                        backgroundClip: "text",
                      }}
                    >
                      ${(grandTotal / 100).toFixed(2)}
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 text-emerald-800/40" />
                  </div>
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
