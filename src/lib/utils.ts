import { formatUnits, parseUnits } from "viem";

/**
 * Format a bigint token amount into a human-readable string.
 * @param val      Raw token amount (e.g. 1000000000000000000n for 1 ETH)
 * @param decimals Token decimal places (default 18)
 * @param display  Number of decimal places to show (default 4)
 */
export function fmt(val: bigint, decimals = 18, display = 4): string {
  const n = parseFloat(formatUnits(val, decimals));
  if (n === 0) return "0";
  if (n < 0.0001) return "<0.0001";
  return n.toFixed(display).replace(/\.?0+$/, "");
}

/**
 * Parse a user-entered string into a bigint token amount.
 * Returns 0n on invalid input rather than throwing.
 * @param val      User input string (e.g. "1.5")
 * @param decimals Token decimal places (default 18)
 */
export function toUnits(val: string, decimals = 18): bigint {
  try {
    return parseUnits(val || "0", decimals);
  } catch {
    return 0n;
  }
}

/**
 * Format an 18-decimal fixed-point price for display.
 * Prices from the contract are scaled by 1e18 (e.g. priceAInB()).
 * @param price  18-decimal fixed-point bigint from contract
 */
export function priceDisplay(price: bigint): string {
  const n = parseFloat(formatUnits(price, 18));
  return n === 0 ? "—" : n.toFixed(6);
}
