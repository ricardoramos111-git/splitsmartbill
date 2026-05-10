import { ReactNode } from "react";
import { ChevronDown, Receipt } from "lucide-react";

const PEOPLE = [
  { name: "Alice", isYou: true, paid: false, total: 5847, items: 3 },
  { name: "Marcus", isYou: false, paid: true, total: 5847, items: 2 },
  { name: "Sarah", isYou: false, paid: false, total: 5847, items: 4 },
  { name: "Jordan", isYou: false, paid: false, total: 5848, items: 2 },
];

function PersonCard({ p }: { p: typeof PEOPLE[number] }) {
  return (
    <div
      className="rounded-2xl overflow-hidden relative bg-white"
      style={{
        border: p.paid
          ? "1px solid rgba(16,185,129,0.30)"
          : "1px solid rgb(226,232,240)",
        boxShadow: p.isYou
          ? "0 2px 8px rgba(0,0,0,0.06)"
          : "0 1px 4px rgba(0,0,0,0.04)",
        background: p.paid ? "rgba(240,253,247,0.6)" : "white",
      }}
    >
      <div
        className="absolute left-0 top-2 bottom-2 w-[4px] rounded-full"
        style={{
          background: p.paid
            ? "linear-gradient(to bottom, hsl(160, 84%, 45%), hsl(160, 84%, 35%))"
            : p.isYou
            ? "linear-gradient(to bottom, #334155, #475569)"
            : "rgb(203,213,225)",
        }}
      />
      <div className="flex items-center justify-between pl-4 pr-3 py-2.5">
        <div className="flex items-center gap-2">
          <div
            className="h-8 w-8 rounded-full border-2 flex items-center justify-center font-semibold text-xs"
            style={{
              borderColor: p.paid
                ? "rgba(16,185,129,0.30)"
                : p.isYou
                ? "rgb(203,213,225)"
                : "rgb(226,232,240)",
              background: p.paid
                ? "rgba(240,253,247,0.6)"
                : p.isYou
                ? "rgb(241,245,249)"
                : "rgb(248,250,252)",
              color: p.paid
                ? "hsl(160, 70%, 30%)"
                : p.isYou
                ? "rgb(51,65,85)"
                : "rgb(100,116,139)",
            }}
          >
            {p.name.charAt(0)}
          </div>
          <div className="text-left">
            <div className="flex items-center gap-1.5">
              <span
                className="font-semibold text-sm"
                style={{
                  color: p.paid ? "rgb(148,163,184)" : "rgb(15,23,42)",
                }}
              >
                {p.name}
              </span>
              {p.isYou && (
                <span className="bg-slate-800 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                  You
                </span>
              )}
            </div>
            <span
              className="text-[10px] font-semibold"
              style={{
                color: p.paid ? "hsl(160, 70%, 32%)" : "rgb(245,158,11)",
              }}
            >
              {p.paid ? "Paid" : "Owes"}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex flex-col items-end">
            <span
              className="font-bold text-lg"
              style={{
                color: p.paid ? "hsl(160, 55%, 28%)" : "rgb(15,23,42)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              ${(p.total / 100).toFixed(2)}
            </span>
            <span className="text-[10px] text-slate-400 font-normal">
              total owed
            </span>
          </div>
          {p.isYou && !p.paid && (
            <button className="px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-bold">
              Pay
            </button>
          )}
          <ChevronDown className="h-4 w-4 text-slate-400" />
        </div>
      </div>
    </div>
  );
}

export function Screen({ card }: { card: ReactNode }) {
  return (
    <div className="min-h-screen w-full bg-[#f8faf9] font-['Plus_Jakarta_Sans']">
      {/* App header */}
      <div className="px-4 pt-4 pb-2 bg-[#f8faf9]">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 flex items-center justify-center shadow-sm">
              <Receipt className="h-5 w-5 text-white" strokeWidth={2.2} />
            </div>
            <div>
              <div className="text-[11px] text-slate-400 font-semibold tracking-wider uppercase leading-none">
                Friday Dinner
              </div>
              <div className="text-[15px] font-bold text-slate-800 leading-tight">
                Casa Bonita
              </div>
            </div>
          </div>
          <div className="text-[11px] text-slate-400 font-medium">7:42 PM</div>
        </div>
        <h2 className="font-bold text-[22px] text-slate-900">Bill Summary</h2>
      </div>

      {/* Sticky-style grand total card */}
      <div className="sticky top-0 z-10">{card}</div>

      {/* People */}
      <div className="px-4 pt-1 pb-4 space-y-2">
        {PEOPLE.map((p) => (
          <PersonCard key={p.name} p={p} />
        ))}

        <div className="pt-2 px-1">
          <div className="text-[11px] font-bold text-slate-400 tracking-[0.14em] uppercase mb-1.5">
            Activity
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[12px] text-slate-600 bg-white rounded-lg px-3 py-2 border border-slate-100">
              <span>Marcus paid $58.47</span>
              <span className="text-slate-400 text-[10px]">2m ago</span>
            </div>
            <div className="flex items-center justify-between text-[12px] text-slate-600 bg-white rounded-lg px-3 py-2 border border-slate-100">
              <span>You added a 17% tip</span>
              <span className="text-slate-400 text-[10px]">5m ago</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
