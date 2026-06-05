"use client";
import { useState } from "react";
import { SwapCard } from "@/components/SwapCard";
import { LiquidityCard } from "@/components/LiquidityCard";
import { PoolStats } from "@/components/PoolStats";

/**
 * Main page — two-column layout on large screens, stacked on mobile.
 *
 * Left column:  Swap / Liquidity card (with inner tab bar)
 * Right column: Pool Stats, balances, and faucet
 *
 * The outer tab bar (Swap / Liquidity) controls which card is shown.
 * The inner tab bar inside LiquidityCard controls Add / Remove.
 */
export default function Home() {
  const [tab, setTab] = useState<"swap" | "liquidity">("swap");

  return (
    <div className="max-w-5xl mx-auto px-4 py-12">
      {/* ── Hero heading ───────────────────────────────────────────── */}
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold text-white mb-2">
          Swap<span className="text-violet-400">X</span>
        </h1>
        <p className="text-gray-400">
          Minimal AMM &middot; Constant Product &middot; Base Sepolia
        </p>
      </div>

      {/* ── Two-column grid ─────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        {/* Left: Swap / Liquidity panel */}
        <div className="rounded-2xl border border-white/10 bg-white/5 p-6 space-y-5">
          {/* Outer tab bar */}
          <div className="flex gap-1 bg-black/30 rounded-xl p-1">
            {(["swap", "liquidity"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all capitalize ${
                  tab === t
                    ? "bg-violet-600 text-white"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {tab === "swap" ? <SwapCard /> : <LiquidityCard />}
        </div>

        {/* Right: Pool stats + faucet */}
        <PoolStats />
      </div>
    </div>
  );
}
