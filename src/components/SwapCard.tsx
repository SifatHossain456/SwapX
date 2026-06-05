"use client";
import { useState } from "react";
import { TOKEN_A_ADDRESS, TOKEN_B_ADDRESS } from "@/lib/contracts";
import {
  useAmountOut,
  useSwap,
  useTokenBalances,
  usePoolStats,
} from "@/hooks/useSwapX";
import { fmt, toUnits } from "@/lib/utils";

/**
 * SwapCard is the main trading interface.
 *
 * Features:
 * - Toggle direction: SWXA→SWXB or SWXB→SWXA
 * - Live output preview as user types (calls getAmountOut view function)
 * - Rate display: "1 SWXA ≈ X.XXXX SWXB"
 * - 5% slippage tolerance applied automatically (minOut = amountOut * 95%)
 * - Loading states for wallet confirmation and tx mining
 * - Success state after swap completes
 *
 * SLIPPAGE TOLERANCE:
 *   We compute: minOut = amountOut * 95 / 100
 *   This means we'll accept up to 5% worse price than the preview.
 *   In production, let users configure this (0.1%, 0.5%, 1%, custom).
 */
export function SwapCard() {
  const [aToB, setAToB] = useState(true);
  const [amountIn, setAmountIn] = useState("");

  const bals = useTokenBalances();
  const stats = usePoolStats();
  const tokenIn = aToB ? TOKEN_A_ADDRESS : TOKEN_B_ADDRESS;
  const amountInWei = toUnits(amountIn);

  // Live quote from contract (re-fetches on amountIn change)
  const { data: amountOut } = useAmountOut(tokenIn, amountInWei);
  const { doSwap, isPending, isConfirming, isSuccess } = useSwap();

  const handleSwap = async () => {
    if (!amountInWei || !amountOut) return;
    // 5% slippage: accept at least 95% of the quoted output
    const minOut = (amountOut * 95n) / 100n;
    try {
      await doSwap(tokenIn, amountInWei, minOut);
      setAmountIn("");
      bals.refetch();
      stats.refetch();
    } catch {
      // Error is shown by the wallet; we just keep the input intact
    }
  };

  const inBal = aToB ? bals.balA : bals.balB;
  const outBal = aToB ? bals.balB : bals.balA;
  const inSym = aToB ? "SWXA" : "SWXB";
  const outSym = aToB ? "SWXB" : "SWXA";

  const inputClass =
    "w-full bg-transparent text-3xl font-light outline-none placeholder-gray-600 text-white";

  // Success state — show confirmation and reset option
  if (isSuccess) {
    return (
      <div className="text-center py-8 space-y-3">
        <p className="text-4xl">&#10003;</p>
        <p className="text-white font-semibold">Swap successful!</p>
        <button
          onClick={() => setAmountIn("")}
          className="text-violet-400 text-sm hover:underline"
        >
          Swap again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* ── Input token ─────────────────────────────────────────────── */}
      <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
        <div className="flex justify-between mb-2">
          <span className="text-sm text-gray-400">You pay</span>
          <span className="text-xs text-gray-500">
            Bal: {fmt(inBal)} {inSym}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <input
            className={inputClass}
            placeholder="0.0"
            value={amountIn}
            onChange={(e) => setAmountIn(e.target.value)}
            type="number"
            min="0"
          />
          <span className="text-white font-medium bg-white/10 px-3 py-1.5 rounded-lg text-sm whitespace-nowrap">
            {inSym}
          </span>
        </div>
      </div>

      {/* ── Flip direction button ────────────────────────────────────── */}
      <div className="flex justify-center">
        <button
          onClick={() => setAToB(!aToB)}
          className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 transition flex items-center justify-center text-gray-300 hover:text-white"
        >
          &#8597;
        </button>
      </div>

      {/* ── Output token ─────────────────────────────────────────────── */}
      <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
        <div className="flex justify-between mb-2">
          <span className="text-sm text-gray-400">You receive</span>
          <span className="text-xs text-gray-500">
            Bal: {fmt(outBal)} {outSym}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <p className="text-3xl font-light text-gray-300 flex-1">
            {amountOut && amountOut > 0n ? fmt(amountOut) : "0.0"}
          </p>
          <span className="text-white font-medium bg-white/10 px-3 py-1.5 rounded-lg text-sm whitespace-nowrap">
            {outSym}
          </span>
        </div>
      </div>

      {/* ── Rate and fee info ────────────────────────────────────────── */}
      {amountOut && amountOut > 0n && amountInWei > 0n && (
        <p className="text-xs text-gray-500 text-center">
          1 {inSym} &asymp;{" "}
          {fmt((amountOut * BigInt(1e18)) / amountInWei, 18, 6)} {outSym} &middot;
          0.3% fee &middot; 5% slippage tolerance
        </p>
      )}

      {/* ── Swap button ─────────────────────────────────────────────── */}
      <button
        onClick={handleSwap}
        disabled={
          !amountIn ||
          !amountOut ||
          amountOut === 0n ||
          isPending ||
          isConfirming
        }
        className="w-full py-4 rounded-2xl bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white font-semibold text-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {isPending
          ? "Confirm in wallet..."
          : isConfirming
          ? "Processing..."
          : "Swap"}
      </button>
    </div>
  );
}
