// ─────────────────────────────────────────────────────────────────────────────
// CONTRACT ADDRESSES
// Replace these with the real addresses after running: cd contracts && npx hardhat run scripts/deploy.js --network baseSepolia
// The deploy script prints the exact lines to paste here.
// ─────────────────────────────────────────────────────────────────────────────
export const TOKEN_A_ADDRESS = "0x0000000000000000000000000000000000000000" as `0x${string}`;
export const TOKEN_B_ADDRESS = "0x0000000000000000000000000000000000000000" as `0x${string}`;
export const POOL_ADDRESS = "0x0000000000000000000000000000000000000000" as `0x${string}`;

// ─────────────────────────────────────────────────────────────────────────────
// ERC20 ABI (SwapXToken)
// Includes: mint (faucet), balanceOf, approve, allowance, name, symbol, decimals
// Events: Transfer
// ─────────────────────────────────────────────────────────────────────────────
export const ERC20_ABI = [
  {
    name: "mint",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "to", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [],
  },
  {
    name: "balanceOf",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    name: "approve",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    name: "allowance",
    type: "function",
    stateMutability: "view",
    inputs: [
      { name: "owner", type: "address" },
      { name: "spender", type: "address" },
    ],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    name: "name",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "string" }],
  },
  {
    name: "symbol",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "string" }],
  },
  {
    name: "decimals",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint8" }],
  },
  {
    name: "Transfer",
    type: "event",
    inputs: [
      { indexed: true, name: "from", type: "address" },
      { indexed: true, name: "to", type: "address" },
      { indexed: false, name: "value", type: "uint256" },
    ],
  },
  {
    name: "Approval",
    type: "event",
    inputs: [
      { indexed: true, name: "owner", type: "address" },
      { indexed: true, name: "spender", type: "address" },
      { indexed: false, name: "value", type: "uint256" },
    ],
  },
] as const;

// ─────────────────────────────────────────────────────────────────────────────
// POOL ABI (SwapXPool)
// Includes all AMM functions + LP token functions (pool IS an ERC20)
// Events: LiquidityAdded, LiquidityRemoved, Swapped
// ─────────────────────────────────────────────────────────────────────────────
export const POOL_ABI = [
  // ── AMM write functions ──────────────────────────────────────────────────
  {
    name: "addLiquidity",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "amountA", type: "uint256" },
      { name: "amountB", type: "uint256" },
      { name: "minLP", type: "uint256" },
    ],
    outputs: [{ name: "lpMinted", type: "uint256" }],
  },
  {
    name: "removeLiquidity",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "lpAmount", type: "uint256" },
      { name: "minA", type: "uint256" },
      { name: "minB", type: "uint256" },
    ],
    outputs: [
      { name: "outA", type: "uint256" },
      { name: "outB", type: "uint256" },
    ],
  },
  {
    name: "swap",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "tokenIn", type: "address" },
      { name: "amountIn", type: "uint256" },
      { name: "minOut", type: "uint256" },
    ],
    outputs: [{ name: "amountOut", type: "uint256" }],
  },
  // ── AMM read functions ───────────────────────────────────────────────────
  {
    name: "getAmountOut",
    type: "function",
    stateMutability: "view",
    inputs: [
      { name: "tokenIn", type: "address" },
      { name: "amountIn", type: "uint256" },
    ],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    name: "priceAInB",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    name: "priceBInA",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    name: "getLiquidityValue",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "lpAmount", type: "uint256" }],
    outputs: [
      { name: "outA", type: "uint256" },
      { name: "outB", type: "uint256" },
    ],
  },
  {
    name: "reserveA",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    name: "reserveB",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    name: "tokenA",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "address" }],
  },
  {
    name: "tokenB",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "address" }],
  },
  // ── ERC20 functions (LP token) ───────────────────────────────────────────
  {
    name: "totalSupply",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    name: "balanceOf",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    name: "approve",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
  // ── Events ──────────────────────────────────────────────────────────────
  {
    name: "LiquidityAdded",
    type: "event",
    inputs: [
      { indexed: true, name: "provider", type: "address" },
      { indexed: false, name: "amountA", type: "uint256" },
      { indexed: false, name: "amountB", type: "uint256" },
      { indexed: false, name: "lpMinted", type: "uint256" },
    ],
  },
  {
    name: "LiquidityRemoved",
    type: "event",
    inputs: [
      { indexed: true, name: "provider", type: "address" },
      { indexed: false, name: "amountA", type: "uint256" },
      { indexed: false, name: "amountB", type: "uint256" },
      { indexed: false, name: "lpBurned", type: "uint256" },
    ],
  },
  {
    name: "Swapped",
    type: "event",
    inputs: [
      { indexed: true, name: "user", type: "address" },
      { indexed: false, name: "tokenIn", type: "address" },
      { indexed: false, name: "amountIn", type: "uint256" },
      { indexed: false, name: "amountOut", type: "uint256" },
    ],
  },
] as const;
