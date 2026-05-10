import { ChevronDown } from "lucide-react";

export function Current() {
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
                "linear-gradient(135deg, rgba(255,255,255,0.95) 0%, rgba(250,253,251,0.93) 100%)",
              border: "1px solid rgba(0,0,0,0.05)",
              boxShadow:
                "0 4px 20px rgba(0,0,0,0.07), 0 1px 4px rgba(0,0,0,0.04)",
            }}
          >
            <div
              className="absolute left-0 top-2 bottom-2 w-[4px] rounded-full"
              style={{
                background:
                  "linear-gradient(to bottom, hsl(160, 84%, 45%), hsl(160, 84%, 35%))",
              }}
            />
            <div className="flex justify-center pt-1.5 pb-0">
              <div className="w-8 h-0.5 rounded-full bg-black/12" />
            </div>
            <button className="w-full px-4 py-3 pl-5 relative z-10 text-left">
              <div style={{ fontVariantNumeric: "tabular-nums" }}>
                <div className="flex items-end">
                  <div className="flex-1 min-w-0">
                    <div className="text-[10px] text-slate-400 font-medium tracking-wider uppercase mb-0.5">
                      Total
                    </div>
                    <div className="text-[15px] font-semibold text-slate-500">
                      ${(baseBeforeTip / 100).toFixed(2)}
                    </div>
                  </div>
                  <span className="text-[14px] text-slate-300 font-light mx-1.5 pb-0.5">
                    +
                  </span>
                  <div className="flex-1 min-w-0 border-l border-slate-200/60 pl-3">
                    <div className="text-[10px] text-slate-400 font-medium tracking-wider uppercase mb-0.5">
                      Tip ({tipPctStr}%)
                    </div>
                    <div className="text-[15px] font-semibold">
                      <span className="text-amber-600">
                        ${(combinedTip / 100).toFixed(2)}
                      </span>
                      <span className="text-slate-400 font-normal text-[11px] ml-0.5">
                        tip
                      </span>
                    </div>
                  </div>
                  <span className="text-[14px] text-slate-300 font-light mx-1.5 pb-0.5">
                    =
                  </span>
                  <div className="flex-none border-l border-slate-200/60 pl-3 pr-1">
                    <div className="text-[10px] text-slate-400 font-medium tracking-wider uppercase mb-0.5">
                      Grand Total
                    </div>
                    <div className="flex items-center gap-1">
                      <span
                        className="text-[20px] font-bold"
                        style={{ color: "hsl(160, 55%, 30%)" }}
                      >
                        ${(grandTotal / 100).toFixed(2)}
                      </span>
                      <ChevronDown className="h-3.5 w-3.5 text-black/25" />
                    </div>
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
