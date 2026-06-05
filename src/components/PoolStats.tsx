"use client";
import {
  usePoolStats,
  useTokenBalances,
  useMintToken,
  useApprove,
} from "@/hooks/useSwapX";
import { TOKEN_A_ADDRESS, TOKEN_B_ADDRESS } from "@/lib/contracts";
import { fmt, priceDisplay } from "@/lib/utils";
import { parseUnits } from "viem";

/**
 * PoolStats renders the right-hand panel with three sections:
 *
 * 1. Pool Stats — live reserves, LP supply, and price (from on-chain reads)
 * 2. Your Balances — SWXA, SWXB, and LP token balances for connected wallet
 * 3. Testnet Faucet — mint 1000 SWXA or SWXB, plus approve buttons
 *
 * The approve buttons appear only when allowance === 0n, which means
 * the pool can't spend your tokens yet. This is the standard DeFi UX:
 * "first approve, then interact."
 */
export function PoolStats() {
  const stats = usePoolStats();
  const bals = useTokenBalances();
  const mintA = useMintToken(TOKEN_A_ADDRESS);
  const mintB = useMintToken(TOKEN_B_ADDRESS);
  const approveA = useApprove(TOKEN_A_ADDRESS);
  const approveB = useApprove(TOKEN_B_ADDRESS);

  const handleMint = async (which: "A" | "B") => {
    // Mint 1000 tokens (1000 * 10^18 in raw units)
    const amount = parseUnits("1000", 18);
    if (which === "A") {
      await mintA.mint(amount);
      bals.refetch();
    } else {
      await mintB.mint(amount);
      bals.refetch();
    }
  };

  const btnClass =
    "px-3 py-2 rounded-lg text-sm font-medium transition-all disabled:opacity-40";

  return (
    <div className="space-y-4">
      {/* ── Pool reserves ──────────────────────────────────────────── */}
      <div className="rounded-2xl border border-white/10 bg-white/5 p-5 space-y-3">
        <p className="text-xs text-gray-400 uppercase tracking-wider">Pool Stats</p>
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: "Reserve SWXA", val: fmt(stats.reserveA) },
            { label: "Reserve SWXB", val: fmt(stats.reserveB) },
            { label: "LP Supply", val: fmt(stats.totalSupply) },
            { label: "Price A→B", val: priceDisplay(stats.priceAInB) },
          ].map(({ label, val }) => (
            <div key={label} className="bg-black/30 rounded-xl p-3">
              <p className="text-lg font-semibold text-white">{val}</p>
              <p className="text-xs text-gray-500 mt-0.5">{label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── Your balances ───────────────────────────────────────────── */}
      <div className="rounded-2xl border border-white/10 bg-white/5 p-5 space-y-2">
        <p className="text-xs text-gray-400 uppercase tracking-wider">Your Balances</p>
        <div className="flex justify-between text-sm">
          <span className="text-gray-400">SWXA</span>
          <span className="text-white font-medium">{fmt(bals.balA)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-gray-400">SWXB</span>
          <span className="text-white font-medium">{fmt(bals.balB)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-gray-400">LP Tokens</span>
          <span className="text-violet-400 font-medium">{fmt(bals.balLP)}</span>
        </div>
      </div>

      {/* ── Testnet faucet ──────────────────────────────────────────── */}
      <div className="rounded-2xl border border-white/10 bg-white/5 p-5 space-y-3">
        <p className="text-xs text-gray-400 uppercase tracking-wider">Testnet Faucet</p>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => handleMint("A")}
            disabled={mintA.isPending || mintA.isConfirming}
            className={`${btnClass} bg-violet-600/20 hover:bg-violet-600/30 text-violet-300 border border-violet-600/30`}
          >
            {mintA.isPending || mintA.isConfirming ? "Minting..." : "Mint 1000 SWXA"}
          </button>
          <button
            onClick={() => handleMint("B")}
            disabled={mintB.isPending || mintB.isConfirming}
            className={`${btnClass} bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-600/30`}
          >
            {mintB.isPending || mintB.isConfirming ? "Minting..." : "Mint 1000 SWXB"}
          </button>
        </div>

        {/* Approve buttons — only shown when allowance is 0 */}
        {bals.allowA === 0n && (
          <button
            onClick={() => approveA.approve()}
            disabled={approveA.isPending}
            className={`${btnClass} w-full bg-yellow-600/20 hover:bg-yellow-600/30 text-yellow-300 border border-yellow-600/30`}
          >
            {approveA.isPending ? "Approving..." : "Approve SWXA for pool"}
          </button>
        )}
        {bals.allowB === 0n && (
          <button
            onClick={() => approveB.approve()}
            disabled={approveB.isPending}
            className={`${btnClass} w-full bg-yellow-600/20 hover:bg-yellow-600/30 text-yellow-300 border border-yellow-600/30`}
          >
            {approveB.isPending ? "Approving..." : "Approve SWXB for pool"}
          </button>
        )}
      </div>
    </div>
  );
}
