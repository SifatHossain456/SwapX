// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title SwapXToken
 * @notice A mintable test ERC20 token for use with SwapX. Anyone can mint — testnet only.
 *
 * ─────────────────────────── ERC20 PRIMER ───────────────────────────
 *
 * ERC20 is the canonical Ethereum fungible-token standard (EIP-20).
 * Every ERC20 contract must implement these core functions:
 *
 *   totalSupply()                          → total tokens in existence
 *   balanceOf(address)                     → token balance of an address
 *   transfer(address to, uint256 amount)   → send tokens to someone
 *   approve(address spender, uint256 amt)  → let spender pull tokens from you
 *   allowance(address owner, address spender) → check approved amount
 *   transferFrom(address from, address to, uint256 amt) → pull pattern
 *
 * WHY TWO TRANSFER METHODS?
 *   - transfer()     : direct "push" — YOU send to someone
 *   - transferFrom() : delegated "pull" — a contract pulls FROM you
 *
 * The approve + transferFrom pattern is essential for DeFi:
 *   1. You approve the AMM pool to spend your tokens
 *   2. The pool calls transferFrom(you, pool, amount) when you swap
 *
 * WHY USE OPENZEPPELIN?
 *   OpenZeppelin's ERC20 is battle-tested and audited. It handles:
 *   - Balance tracking via mapping(address => uint256) _balances
 *   - Allowance tracking via mapping(address => mapping(address => uint256))
 *   - Transfer/Approval event emissions (required by EIP-20)
 *   - Overflow protection (built into Solidity 0.8+)
 *
 * ─────────────────────────────────────────────────────────────────────
 */
contract SwapXToken is ERC20 {
    // Stored separately because ERC20's _decimals is not public.
    // immutable means the value is set once in the constructor and
    // baked into bytecode — slightly cheaper to read than a storage slot.
    uint8 private immutable _dec;

    /**
     * @param name     Human-readable name (e.g. "SwapX Token A")
     * @param symbol   Ticker symbol (e.g. "SWXA")
     * @param decimals_ Number of decimal places (18 is standard, like ETH)
     *
     * WHY 18 DECIMALS?
     *   Ethereum tokens typically use 18 decimals to match ETH's precision.
     *   1 token = 1 * 10^18 in the smallest unit (called a "wei" equivalent).
     *   This avoids floating-point arithmetic in Solidity, which has none.
     */
    constructor(string memory name, string memory symbol, uint8 decimals_)
        ERC20(name, symbol)
    {
        _dec = decimals_;
    }

    /**
     * @notice Returns the number of decimal places this token uses.
     * @dev Overrides OpenZeppelin's default of 18. In our case we always
     *      deploy with 18, but keeping this configurable is good practice.
     */
    function decimals() public view override returns (uint8) {
        return _dec;
    }

    /**
     * @notice Mint `amount` tokens to `to`. Anyone can call this.
     * @dev    WHY PUBLIC MINT?
     *         On a real mainnet token you would restrict minting to an
     *         owner or a governance contract. Here we leave it open so
     *         anyone can get test tokens from the faucet UI without a
     *         backend. NEVER deploy unrestricted mint to mainnet.
     *
     *         _mint() is an internal OpenZeppelin function that:
     *           1. Increases totalSupply
     *           2. Increases balanceOf[to]
     *           3. Emits Transfer(address(0), to, amount)
     *         The Transfer from the zero address is the EIP-20 convention
     *         for "newly minted" tokens.
     */
    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}
