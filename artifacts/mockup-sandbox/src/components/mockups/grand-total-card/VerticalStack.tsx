import { ChevronDown } from "lucide-react";

export function VerticalStack() {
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
                "linear-gradient(160deg, #ffffff 0%, #f4fbf7 100%)",
              border: "1px solid rgba(15,23,42,0.06)",
              boxShadow:
                "0 6px 22px rgba(15,42,28,0.08), 0 1px 3px rgba(0,0,0,0.04), inset 0 1px 0 rgba(255,255,255,0.9)",
            }}
          >
            {/* Tapered accent bar */}
            <div
              className="absolute left-0 top-2 w-[4px] rounded-full"
              style={{
                bottom: "12%",
                background:
                  "linear-gradient(to bottom, hsl(160, 84%, 45%), hsl(160, 84%, 38%) 50%, transparent 100%)",
              }}
            />
            <div className="flex justify-center pt-1.5 pb-0">
              <div className="w-8 h-0.5 rounded-full bg-emerald-700/15" />
            </div>

            <button
              className="w-full px-5 py-3 pl-6 relative z-10 text-left"
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {/* Top supporting row: Total + Tip on a single subtle band */}
              <div className="flex items-center justify-between pb-3">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                    Total
                  </span>
                  <span className="text-[13px] font-semibold text-slate-600">
                    ${(baseBeforeTip / 100).toFixed(2)}
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                    Tip
                  </span>
                  <span className="text-[9.5px] font-bold text-amber-700 bg-amber-100 rounded-full px-1.5 py-[1px] leading-tight relative -top-px">
                    {tipPctStr}%
                  </span>
                  <span className="text-[13px] font-semibold text-amber-600">
                    ${(combinedTip / 100).toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Hairline divider */}
              <div
                className="h-px mb-2.5"
                style={{
                  background:
                    "linear-gradient(to right, transparent, rgba(16,185,129,0.25), transparent)",
                }}
              />

              {/* Hero grand total */}
              <div className="flex items-end justify-between">
                <div>
                  <div className="text-[10.5px] font-bold tracking-[0.16em] uppercase text-emerald-800/75 mb-0.5">
                    Grand Total
                  </div>
                  <div
                    className="text-[34px] font-extrabold leading-none tracking-tight"
                    style={{
                      background:
                        "linear-gradient(135deg, hsl(160, 70%, 22%) 0%, hsl(160, 84%, 42%) 100%)",
                      WebkitBackgroundClip: "text",
                      WebkitTextFillColor: "transparent",
                      backgroundClip: "text",
                    }}
                  >
                    ${(grandTotal / 100).toFixed(2)}
                  </div>
                </div>
                <ChevronDown
                  className="h-5 w-5 text-emerald-800/40 mb-1"
                  strokeWidth={2.4}
                />
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
