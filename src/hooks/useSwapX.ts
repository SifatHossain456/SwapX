"use client";
import {
  useReadContract,
  useWriteContract,
  useWaitForTransactionReceipt,
  useAccount,
} from "wagmi";
import {
  TOKEN_A_ADDRESS,
  TOKEN_B_ADDRESS,
  POOL_ADDRESS,
  ERC20_ABI,
  POOL_ABI,
} from "@/lib/contracts";
import { maxUint256 } from "viem";

// ─────────────────────────────────────────────────────────────────────────────
// POOL READ HOOKS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Reads all pool stats needed for the PoolStats panel.
 * Returns live on-chain values for reserves, LP supply, and prices.
 *
 * WHY SEPARATE CALLS?
 * wagmi's useReadContract maps to a single eth_call. We make 5 separate calls
 * because the contract exposes them as separate view functions. In production
 * you'd use a Multicall contract to batch them into one RPC round-trip.
 */
export function usePoolStats() {
  const rA = useReadContract({
    address: POOL_ADDRESS,
    abi: POOL_ABI,
    functionName: "reserveA",
  });
  const rB = useReadContract({
    address: POOL_ADDRESS,
    abi: POOL_ABI,
    functionName: "reserveB",
  });
  const supply = useReadContract({
    address: POOL_ADDRESS,
    abi: POOL_ABI,
    functionName: "totalSupply",
  });
  const priceA = useReadContract({
    address: POOL_ADDRESS,
    abi: POOL_ABI,
    functionName: "priceAInB",
  });
  const priceB = useReadContract({
    address: POOL_ADDRESS,
    abi: POOL_ABI,
    functionName: "priceBInA",
  });

  return {
    reserveA: rA.data ?? 0n,
    reserveB: rB.data ?? 0n,
    totalSupply: supply.data ?? 0n,
    priceAInB: priceA.data ?? 0n,
    priceBInA: priceB.data ?? 0n,
    refetch: () => {
      rA.refetch();
      rB.refetch();
      supply.refetch();
      priceA.refetch();
      priceB.refetch();
    },
  };
}

/**
 * Preview swap output for a given input amount.
 * Calls the contract's view function getAmountOut — no gas, no signing.
 * query.enabled ensures we skip the call when amountIn is 0 (saves RPC calls).
 */
export function useAmountOut(tokenIn: `0x${string}`, amountIn: bigint) {
  return useReadContract({
    address: POOL_ADDRESS,
    abi: POOL_ABI,
    functionName: "getAmountOut",
    args: [tokenIn, amountIn],
    query: { enabled: amountIn > 0n },
  });
}

/**
 * Preview how much tokenA and tokenB you'd receive for burning lpAmount LP tokens.
 * Used in the "Remove Liquidity" tab to show the expected output before confirming.
 */
export function useLiquidityValue(lpAmount: bigint) {
  return useReadContract({
    address: POOL_ADDRESS,
    abi: POOL_ABI,
    functionName: "getLiquidityValue",
    args: [lpAmount],
    query: { enabled: lpAmount > 0n },
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// TOKEN READ HOOKS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Reads balances and allowances for the connected wallet.
 *
 * WHY TRACK ALLOWANCES?
 * Before any transferFrom call (addLiquidity, swap), the user must have
 * approved the pool to spend their tokens. We check allowances so the UI
 * can show "Approve SWXA" buttons before the user tries to interact.
 *
 * query.enabled: !!address — skip all calls when wallet is not connected.
 */
export function useTokenBalances() {
  const { address } = useAccount();

  const balA = useReadContract({
    address: TOKEN_A_ADDRESS,
    abi: ERC20_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });
  const balB = useReadContract({
    address: TOKEN_B_ADDRESS,
    abi: ERC20_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });
  const balLP = useReadContract({
    address: POOL_ADDRESS,
    abi: POOL_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });
  const allowA = useReadContract({
    address: TOKEN_A_ADDRESS,
    abi: ERC20_ABI,
    functionName: "allowance",
    args: address ? [address, POOL_ADDRESS] : undefined,
    query: { enabled: !!address },
  });
  const allowB = useReadContract({
    address: TOKEN_B_ADDRESS,
    abi: ERC20_ABI,
    functionName: "allowance",
    args: address ? [address, POOL_ADDRESS] : undefined,
    query: { enabled: !!address },
  });

  return {
    balA: balA.data ?? 0n,
    balB: balB.data ?? 0n,
    balLP: balLP.data ?? 0n,
    allowA: allowA.data ?? 0n,
    allowB: allowB.data ?? 0n,
    refetch: () => {
      balA.refetch();
      balB.refetch();
      balLP.refetch();
      allowA.refetch();
      allowB.refetch();
    },
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// TOKEN WRITE HOOKS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Mint test tokens from the faucet.
 * SwapXToken.mint() is unrestricted — anyone can call it on testnet.
 *
 * useWriteContract: initiates the wallet signing flow (MetaMask popup)
 * useWaitForTransactionReceipt: polls until the tx is mined (1 confirmation)
 */
export function useMintToken(tokenAddress: `0x${string}`) {
  const { address } = useAccount();
  const { writeContractAsync, isPending, data: hash } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  const mint = async (amount: bigint) => {
    if (!address) return;
    return writeContractAsync({
      address: tokenAddress,
      abi: ERC20_ABI,
      functionName: "mint",
      args: [address, amount],
    });
  };

  return { mint, isPending, isConfirming, isSuccess };
}

/**
 * Approve the pool to spend the maximum possible amount of a token.
 *
 * WHY maxUint256?
 * Approving the max avoids needing re-approvals as the user swaps more.
 * This is the standard pattern for most DeFi UIs (Uniswap, Aave, etc.).
 * Trade-off: if the pool contract were compromised, it could drain all tokens.
 * For production, consider using exact-amount approvals instead.
 */
export function useApprove(tokenAddress: `0x${string}`) {
  const { writeContractAsync, isPending, data: hash } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  const approve = async () =>
    writeContractAsync({
      address: tokenAddress,
      abi: ERC20_ABI,
      functionName: "approve",
      args: [POOL_ADDRESS, maxUint256],
    });

  return { approve, isPending, isConfirming, isSuccess };
}

// ─────────────────────────────────────────────────────────────────────────────
// POOL WRITE HOOKS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Execute a swap.
 * Calls SwapXPool.swap(tokenIn, amountIn, minOut).
 * The caller must have approved the pool to spend tokenIn beforehand.
 */
export function useSwap() {
  const { writeContractAsync, isPending, data: hash } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  const doSwap = async (
    tokenIn: `0x${string}`,
    amountIn: bigint,
    minOut: bigint
  ) =>
    writeContractAsync({
      address: POOL_ADDRESS,
      abi: POOL_ABI,
      functionName: "swap",
      args: [tokenIn, amountIn, minOut],
    });

  return { doSwap, isPending, isConfirming, isSuccess };
}

/**
 * Add liquidity to the pool.
 * Calls SwapXPool.addLiquidity(amountA, amountB, minLP).
 * minLP = 0n here — the UI doesn't enforce LP slippage (acceptable for testnet).
 * Requires prior approval of both tokenA and tokenB.
 */
export function useAddLiquidity() {
  const { writeContractAsync, isPending, data: hash } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  const addLiq = async (amountA: bigint, amountB: bigint) =>
    writeContractAsync({
      address: POOL_ADDRESS,
      abi: POOL_ABI,
      functionName: "addLiquidity",
      args: [amountA, amountB, 0n],
    });

  return { addLiq, isPending, isConfirming, isSuccess };
}

/**
 * Remove liquidity from the pool.
 * Calls SwapXPool.removeLiquidity(lpAmount, minA, minB).
 * minA = minB = 0n — testnet convenience (no slippage protection on removal).
 */
export function useRemoveLiquidity() {
  const { writeContractAsync, isPending, data: hash } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  const removeLiq = async (lpAmount: bigint) =>
    writeContractAsync({
      address: POOL_ADDRESS,
      abi: POOL_ABI,
      functionName: "removeLiquidity",
      args: [lpAmount, 0n, 0n],
    });

  return { removeLiq, isPending, isConfirming, isSuccess };
}
