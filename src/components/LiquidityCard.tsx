"use client";
import { useState } from "react";
import {
  useAddLiquidity,
  useRemoveLiquidity,
  useTokenBalances,
  useLiquidityValue,
  usePoolStats,
} from "@/hooks/useSwapX";
import { fmt, toUnits } from "@/lib/utils";

/**
 * LiquidityCard has two tabs: Add and Remove.
 *
 * ADD LIQUIDITY TAB:
 *   - Enter amounts of SWXA and SWXB to deposit
 *   - Both tokens are deposited simultaneously (pool takes both)
 *   - For best results, deposit at the current pool ratio (price)
 *   - If you deposit at a different ratio, you get LP credit only for
 *     the smaller proportion (see SwapXPool.sol comments for why)
 *
 * REMOVE LIQUIDITY TAB:
 *   - Enter LP token amount to burn
 *   - "Max" button fills in your full LP balance
 *   - Live preview shows how much SWXA and SWXB you'll receive back
 *   - Preview uses getLiquidityValue() view function (no gas)
 *
 * STATE MANAGEMENT:
 *   All input state is local (useState). After a successful tx,
 *   we call refetch() to update balances and pool stats from chain.
 */
export function LiquidityCard() {
  const [tab, setTab] = useState<"add" | "remove">("add");
  const [amtA, setAmtA] = useState("");
  const [amtB, setAmtB] = useState("");
  const [amtLP, setAmtLP] = useState("");

  const bals = useTokenBalances();
  const stats = usePoolStats();

  const {
    addLiq,
    isPending: addPending,
    isConfirming: addConfirming,
    isSuccess: addOk,
  } = useAddLiquidity();

  const {
    removeLiq,
    isPending: remPending,
    isConfirming: remConfirming,
    isSuccess: remOk,
  } = useRemoveLiquidity();

  const lpWei = toUnits(amtLP);

  // Preview: how much tokenA and tokenB returned for lpWei LP tokens
  const { data: lpValue } = useLiquidityValue(lpWei);

  const inputClass =
    "w-full bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-600 outline-none focus:border-violet-500 transition-colors";

  const handleAdd = async () => {
    try {
      await addLiq(toUnits(amtA), toUnits(amtB));
      setAmtA("");
      setAmtB("");
      bals.refetch();
      stats.refetch();
    } catch {
      // Wallet handles error display
    }
  };

  const handleRemove = async () => {
    try {
      await removeLiq(lpWei);
      setAmtLP("");
      bals.refetch();
      stats.refetch();
    } catch {
      // Wallet handles error display
    }
  };

  return (
    <div className="space-y-4">
      {/* ── Tab bar ──────────────────────────────────────────────────── */}
      <div className="flex gap-1 bg-white/5 rounded-xl p-1">
        {(["add", "remove"] as const).map((t) => (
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

      {tab === "add" ? (
        /* ── ADD LIQUIDITY ─────────────────────────────────────────── */
        <div className="space-y-3">
          {/* SWXA input */}
          <div>
            <div className="flex justify-between mb-1.5">
              <span className="text-sm text-gray-400">SWXA</span>
              <span className="text-xs text-gray-500">Bal: {fmt(bals.balA)}</span>
            </div>
            <input
              className={inputClass}
              placeholder="0.0"
              type="number"
              value={amtA}
              onChange={(e) => setAmtA(e.target.value)}
            />
          </div>

          {/* SWXB input */}
          <div>
            <div className="flex justify-between mb-1.5">
              <span className="text-sm text-gray-400">SWXB</span>
              <span className="text-xs text-gray-500">Bal: {fmt(bals.balB)}</span>
            </div>
            <input
              className={inputClass}
              placeholder="0.0"
              type="number"
              value={amtB}
              onChange={(e) => setAmtB(e.target.value)}
            />
          </div>

          {addOk && (
            <p className="text-green-400 text-sm text-center">Liquidity added!</p>
          )}

          <button
            onClick={handleAdd}
            disabled={!amtA || !amtB || addPending || addConfirming}
            className="w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold transition-all disabled:opacity-40"
          >
            {addPending ? "Confirm..." : addConfirming ? "Adding..." : "Add Liquidity"}
          </button>
        </div>
      ) : (
        /* ── REMOVE LIQUIDITY ──────────────────────────────────────── */
        <div className="space-y-3">
          {/* LP token input with Max button */}
          <div>
            <div className="flex justify-between mb-1.5">
              <span className="text-sm text-gray-400">LP Tokens</span>
              <button
                onClick={() => setAmtLP(fmt(bals.balLP, 18, 8))}
                className="text-xs text-violet-400 hover:underline"
              >
                Max {fmt(bals.balLP)}
              </button>
            </div>
            <input
              className={inputClass}
              placeholder="0.0"
              type="number"
              value={amtLP}
              onChange={(e) => setAmtLP(e.target.value)}
            />
          </div>

          {/* Preview of tokens you'll receive back */}
          {lpValue && lpWei > 0n && (
            <div className="bg-black/20 rounded-xl p-3 text-sm space-y-1">
              <div className="flex justify-between">
                <span className="text-gray-400">SWXA back</span>
                <span className="text-white">{fmt(lpValue[0])}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">SWXB back</span>
                <span className="text-white">{fmt(lpValue[1])}</span>
              </div>
            </div>
          )}

          {remOk && (
            <p className="text-green-400 text-sm text-center">Liquidity removed!</p>
          )}

          <button
            onClick={handleRemove}
            disabled={!amtLP || lpWei === 0n || remPending || remConfirming}
            className="w-full py-3 rounded-xl bg-red-600/80 hover:bg-red-600 text-white font-semibold transition-all disabled:opacity-40"
          >
            {remPending
              ? "Confirm..."
              : remConfirming
              ? "Removing..."
              : "Remove Liquidity"}
          </button>
        </div>
      )}
    </div>
  );
}
