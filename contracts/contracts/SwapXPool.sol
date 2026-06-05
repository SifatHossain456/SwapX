// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title SwapXPool
 * @notice Minimal AMM pool using the constant-product formula: x · y = k
 *         This contract is ALSO an ERC20 — it issues LP (liquidity provider)
 *         tokens to track each depositor's share of the pool.
 *
 * ┌─────────────────────────── CORE CONCEPTS ──────────────────────────┐
 * │                                                                     │
 * │  1. CONSTANT-PRODUCT INVARIANT  x · y = k                          │
 * │     ─────────────────────────────────────────────────────────────  │
 * │     The pool holds two tokens: tokenA (reserve x) and tokenB (y).  │
 * │     The product of their reserves must stay constant after swaps.  │
 * │     This curve ensures:                                             │
 * │       • Deep liquidity near the current price                       │
 * │       • Infinite price range (never fully runs out of either token) │
 * │       • Automatic price discovery — the ratio x/y IS the price     │
 * │                                                                     │
 * │  2. SWAP MATH (0.3% fee)                                            │
 * │     ─────────────────────────────────────────────────────────────  │
 * │     To swap amountIn of tokenA for tokenB:                          │
 * │                                                                     │
 * │       amountInWithFee = amountIn × 997    ← remove 0.3% fee        │
 * │       amountOut = (reserveB × amountInWithFee)                      │
 * │                 / (reserveA × 1000 + amountInWithFee)               │
 * │                                                                     │
 * │     WHY 997/1000 INSTEAD OF 0.997?                                  │
 * │     Solidity has no floats. We multiply everything by 1000 to use   │
 * │     integer arithmetic. 997/1000 = 99.7% = 0.3% fee kept in pool.  │
 * │                                                                     │
 * │     WHERE DOES THE FEE GO?                                          │
 * │     The fee stays in the pool reserves, growing k over time.        │
 * │     LP token holders earn fees proportionally when they exit.       │
 * │                                                                     │
 * │  3. LP TOKENS — THIS CONTRACT IS ITSELF AN ERC20                    │
 * │     ─────────────────────────────────────────────────────────────  │
 * │     When you deposit tokens, you receive LP tokens representing     │
 * │     your share: if you hold 10% of LP supply, you own 10% of both  │
 * │     reserves. When you burn LP tokens, you get back that share.     │
 * │                                                                     │
 * │     WHY MAKE THE POOL CONTRACT AN ERC20?                            │
 * │     Uniswap V2 uses this pattern. It means LP tokens are standard   │
 * │     ERC20s — tradeable, composable with other DeFi protocols.       │
 * │                                                                     │
 * │  4. FIRST DEPOSIT — GEOMETRIC MEAN (sqrt)                           │
 * │     ─────────────────────────────────────────────────────────────  │
 * │     The first LP sets the initial price. LP tokens minted =         │
 * │       sqrt(amountA × amountB) − MINIMUM_LIQUIDITY                   │
 * │                                                                     │
 * │     WHY GEOMETRIC MEAN?                                             │
 * │     It's scale-invariant: depositing 100A + 100B gives the same     │
 * │     LP ratio as 1000A + 1000B. The product encodes the "size"       │
 * │     of the deposit regardless of which token you weight more.       │
 * │                                                                     │
 * │     WHY SUBTRACT MINIMUM_LIQUIDITY?                                 │
 * │     1000 LP units are locked permanently to address(1). This        │
 * │     ensures totalSupply never reaches zero, which would allow an    │
 * │     attacker to "reset" the price by being the sole LP.             │
 * │                                                                     │
 * │  5. SUBSEQUENT DEPOSITS — PROPORTIONAL                              │
 * │     ─────────────────────────────────────────────────────────────  │
 * │     LP minted = min(amountA/reserveA, amountB/reserveB) × totalLP  │
 * │                                                                     │
 * │     WHY min()?                                                       │
 * │     If you try to deposit tokens at a different ratio than the       │
 * │     current pool price, you can only earn LP credit for the         │
 * │     "balanced" portion. Taking the min prevents a new depositor     │
 * │     from extracting value from existing LPs by skewing the ratio.   │
 * │                                                                     │
 * │  6. CHECKS-EFFECTS-INTERACTIONS (CEI) PATTERN                       │
 * │     ─────────────────────────────────────────────────────────────  │
 * │     All functions follow this order:                                 │
 * │       Checks   → validate inputs, revert early on bad state         │
 * │       Effects  → update state variables (reserves, LP supply)       │
 * │       Interactions → external token transfers LAST                  │
 * │                                                                     │
 * │     WHY?                                                             │
 * │     Reentrancy attacks work by re-entering the function before       │
 * │     state is updated. If state is updated BEFORE external calls,    │
 * │     a reentrant call sees the correct post-state and can't exploit   │
 * │     the old stale values. ReentrancyGuard adds a second layer.      │
 * │                                                                     │
 * └─────────────────────────────────────────────────────────────────────┘
 */
contract SwapXPool is ERC20, ReentrancyGuard {

    // ──────────────────────────────────────────────────────────────────
    //  IMMUTABLE STATE
    //  immutable variables are set once in the constructor and stored
    //  in contract bytecode rather than storage. Reads are ~2x cheaper
    //  than reading from storage slots (SLOAD vs CODECOPY).
    // ──────────────────────────────────────────────────────────────────

    /// @notice The two tokens this pool trades between.
    IERC20 public immutable tokenA;
    IERC20 public immutable tokenB;

    // ──────────────────────────────────────────────────────────────────
    //  MUTABLE STATE (stored in contract storage)
    //  reserveA and reserveB track how many tokens the pool THINKS it
    //  holds. We maintain these manually rather than calling
    //  balanceOf(address(this)) to avoid donation attacks and save gas.
    // ──────────────────────────────────────────────────────────────────

    /// @notice Internal accounting of pool's tokenA balance.
    uint256 public reserveA;
    /// @notice Internal accounting of pool's tokenB balance.
    uint256 public reserveB;

    // ──────────────────────────────────────────────────────────────────
    //  CONSTANTS
    // ──────────────────────────────────────────────────────────────────

    /**
     * @dev 1000 LP tokens permanently locked to address(1) on first deposit.
     *
     *      WHY LOCK LIQUIDITY FOREVER?
     *      Without this, the last LP to exit could drain the pool to 0,
     *      making totalSupply = 0. A subsequent deposit would be the "first"
     *      deposit, and that depositor could set an arbitrary price.
     *      Locking 1000 units makes the pool always have nonzero reserves
     *      and nonzero totalSupply, closing this attack vector.
     *
     *      WHY 1000?  Small enough to be economically negligible (worth
     *      ~$0.000001 on most tokens), but enough to anchor the invariant.
     */
    uint256 public constant MINIMUM_LIQUIDITY = 1_000;

    // ──────────────────────────────────────────────────────────────────
    //  CUSTOM ERRORS
    //  Custom errors (introduced in Solidity 0.8.4) are cheaper than
    //  string reverts. They encode as a 4-byte selector instead of an
    //  ABI-encoded string, saving ~50 gas per revert + bytecode size.
    // ──────────────────────────────────────────────────────────────────

    error ZeroAmount();           // Input or output amount is zero
    error InsufficientLiquidity();// Pool has too little to service this op
    error InsufficientOutput();   // Swap would produce zero output
    error InvalidToken();         // tokenIn is not tokenA or tokenB
    error TransferFailed();       // ERC20 transfer returned false
    error SlippageExceeded();     // Output below caller's minOut / minLP

    // ──────────────────────────────────────────────────────────────────
    //  EVENTS
    //  Events are the cheapest way to record historical data on-chain.
    //  They go into the transaction receipt log, not storage.
    //  Indexed fields are stored in Bloom filters for O(1) log lookup.
    // ──────────────────────────────────────────────────────────────────

    event LiquidityAdded(
        address indexed provider,
        uint256 amountA,
        uint256 amountB,
        uint256 lpMinted
    );

    event LiquidityRemoved(
        address indexed provider,
        uint256 amountA,
        uint256 amountB,
        uint256 lpBurned
    );

    event Swapped(
        address indexed user,
        address tokenIn,
        uint256 amountIn,
        uint256 amountOut
    );

    // ──────────────────────────────────────────────────────────────────
    //  CONSTRUCTOR
    // ──────────────────────────────────────────────────────────────────

    /**
     * @param _tokenA Address of the first token (e.g. SWXA)
     * @param _tokenB Address of the second token (e.g. SWXB)
     *
     * WHY DOES THIS INHERIT ERC20?
     * The pool contract IS an ERC20. When you provide liquidity, the pool
     * mints SWXLP tokens to you. These LP tokens are real ERC20 tokens —
     * you can transfer, trade, or use them in other protocols.
     * Inheriting ERC20 gives us _mint, _burn, totalSupply, balanceOf,
     * transfer, etc. for free.
     */
    constructor(address _tokenA, address _tokenB)
        ERC20("SwapX LP Token", "SWXLP")
    {
        tokenA = IERC20(_tokenA);
        tokenB = IERC20(_tokenB);
    }

    // ──────────────────────────────────────────────────────────────────
    //  ADD LIQUIDITY
    // ──────────────────────────────────────────────────────────────────

    /**
     * @notice Deposit tokenA and tokenB, receive LP tokens representing
     *         your share of the pool.
     *
     * @param amountA  Amount of tokenA to deposit (in token's smallest unit)
     * @param amountB  Amount of tokenB to deposit
     * @param minLP    Minimum LP tokens you'll accept (slippage protection).
     *                 Pass 0 to accept any amount (not recommended in prod).
     *
     * @return lpMinted  LP tokens minted to msg.sender
     *
     * FLOW:
     *   1. Validate inputs (Checks)
     *   2. Pull tokens from caller (starts Interaction, but CEI is upheld
     *      because we do the full state update right after)
     *   3. Calculate LP to mint
     *   4. Update reserves (Effects)
     *   5. Mint LP tokens
     *
     * NOTE ON STEP 2: We pull tokens BEFORE calculating LP because we need
     * the tokens in the contract to update reserves. The reserve update
     * happens before any outgoing transfer, maintaining CEI safety.
     */
    function addLiquidity(
        uint256 amountA,
        uint256 amountB,
        uint256 minLP
    ) external nonReentrant returns (uint256 lpMinted) {
        // ── Checks ──────────────────────────────────────────────────
        if (amountA == 0 || amountB == 0) revert ZeroAmount();

        // ── Pull tokens (Interaction — incoming only) ────────────────
        // transferFrom requires prior approval: caller must have called
        // tokenA.approve(address(this), amountA) before this transaction.
        if (!tokenA.transferFrom(msg.sender, address(this), amountA)) revert TransferFailed();
        if (!tokenB.transferFrom(msg.sender, address(this), amountB)) revert TransferFailed();

        uint256 totalLP = totalSupply();

        if (totalLP == 0) {
            // ── FIRST DEPOSIT: Geometric Mean ─────────────────────
            // WHY SQRT(a * b)?
            // The geometric mean is the only function that is:
            //   (a) Scale-invariant: sqrt(100*100) / sqrt(1000*1000) = 1/10
            //       which equals the ratio of deposit sizes — consistent.
            //   (b) Symmetric: sqrt(a*b) == sqrt(b*a)
            //   (c) Bounded: can't be manipulated by choosing extreme ratios
            //
            // Uniswap V2 whitepaper section 3.4 derives this formally.
            lpMinted = _sqrt(amountA * amountB) - MINIMUM_LIQUIDITY;

            // Lock MINIMUM_LIQUIDITY to address(1).
            // address(1) is chosen because it's not address(0) (which some
            // ERC20s block transfers to) but is still an uncontrolled address.
            _mint(address(1), MINIMUM_LIQUIDITY);

        } else {
            // ── SUBSEQUENT DEPOSIT: Proportional ──────────────────
            // How many LP tokens should you receive for amountA?
            //   You're adding amountA/reserveA fraction of the pool's A side.
            //   You should receive that same fraction of total LP supply.
            uint256 lpA = (amountA * totalLP) / reserveA;
            uint256 lpB = (amountB * totalLP) / reserveB;

            // Take the MINIMUM of the two ratios.
            // If lpA < lpB, the caller deposited proportionally MORE B than
            // the pool's current price implies. They only get credit for the
            // A-side proportion. The excess B sits in the pool, benefiting
            // existing LPs (this is a known "loss" for the caller — UIs
            // should always suggest depositing at the current ratio).
            lpMinted = lpA < lpB ? lpA : lpB;
        }

        // ── Slippage guard ───────────────────────────────────────────
        // Between the user's simulation and their tx execution, the pool
        // state may have changed. minLP lets them abort rather than receive
        // fewer LP tokens than expected.
        if (lpMinted < minLP) revert SlippageExceeded();
        if (lpMinted == 0) revert InsufficientLiquidity();

        // ── Effects: update reserves ─────────────────────────────────
        // We update AFTER the pull but BEFORE minting, so that reentrancy
        // during _mint (unlikely for LP tokens, but defensive) sees correct state.
        reserveA += amountA;
        reserveB += amountB;

        // ── Mint LP tokens to provider ───────────────────────────────
        _mint(msg.sender, lpMinted);

        emit LiquidityAdded(msg.sender, amountA, amountB, lpMinted);
    }

    // ──────────────────────────────────────────────────────────────────
    //  REMOVE LIQUIDITY
    // ──────────────────────────────────────────────────────────────────

    /**
     * @notice Burn LP tokens, receive proportional tokenA and tokenB back.
     *
     * @param lpAmount  Amount of LP tokens to burn
     * @param minA      Minimum tokenA to receive (slippage protection)
     * @param minB      Minimum tokenB to receive
     *
     * @return outA  tokenA returned to caller
     * @return outB  tokenB returned to caller
     *
     * MATH:
     *   outA = lpAmount / totalSupply × reserveA
     *   outB = lpAmount / totalSupply × reserveB
     *
     * Because fees accumulate in the reserves over time, outA and outB
     * will be worth slightly more than when you deposited (that's how
     * LPs earn fees — by holding a growing share of the pool).
     *
     * CEI: burn and reserve update happen BEFORE token transfers out.
     */
    function removeLiquidity(
        uint256 lpAmount,
        uint256 minA,
        uint256 minB
    ) external nonReentrant returns (uint256 outA, uint256 outB) {
        // ── Checks ──────────────────────────────────────────────────
        if (lpAmount == 0) revert ZeroAmount();

        uint256 totalLP = totalSupply();

        // Calculate proportional share BEFORE burning (totalSupply changes after burn)
        outA = (lpAmount * reserveA) / totalLP;
        outB = (lpAmount * reserveB) / totalLP;

        // Slippage check: protect against front-running or pool state changes
        if (outA < minA || outB < minB) revert SlippageExceeded();
        if (outA == 0 || outB == 0) revert InsufficientLiquidity();

        // ── Effects: burn LP tokens and update reserves ──────────────
        // We update state BEFORE the outgoing transfers (CEI).
        // _burn checks that msg.sender actually holds lpAmount LP tokens.
        _burn(msg.sender, lpAmount);
        reserveA -= outA;
        reserveB -= outB;

        // ── Interactions: send tokens to caller ──────────────────────
        // External calls come LAST. At this point, reserves and LP supply
        // are already updated, so any reentrancy sees correct state.
        if (!tokenA.transfer(msg.sender, outA)) revert TransferFailed();
        if (!tokenB.transfer(msg.sender, outB)) revert TransferFailed();

        emit LiquidityRemoved(msg.sender, outA, outB, lpAmount);
    }

    // ──────────────────────────────────────────────────────────────────
    //  SWAP
    // ──────────────────────────────────────────────────────────────────

    /**
     * @notice Swap tokenIn for the other token using the constant-product formula.
     *
     * @param tokenIn   Address of the token you're sending (must be tokenA or tokenB)
     * @param amountIn  How many tokens you're sending
     * @param minOut    Minimum tokens you'll accept back (slippage protection)
     *
     * @return amountOut  Tokens sent back to caller
     *
     * ─────────────────── SWAP MATH DERIVATION ───────────────────────
     *
     * Starting invariant:  reserveIn × reserveOut = k
     *
     * After swap (ignoring fee for now):
     *   (reserveIn + amountIn) × (reserveOut − amountOut) = k
     *   ∴ amountOut = reserveOut − k / (reserveIn + amountIn)
     *               = reserveOut × amountIn / (reserveIn + amountIn)
     *
     * With 0.3% fee (997/1000 factor on input):
     *   effectiveIn = amountIn × 997 / 1000
     *
     *   amountOut = (reserveOut × effectiveIn) / (reserveIn + effectiveIn)
     *
     * To avoid division-before-multiplication precision loss, multiply
     * numerator and denominator by 1000:
     *   amountOut = (reserveOut × amountIn × 997)
     *             / (reserveIn × 1000 + amountIn × 997)
     *
     * This is EXACTLY the Uniswap V2 formula. The 0.3% fee stays in
     * the pool as additional reserves, growing k and earning LPs profit.
     *
     * ─────────────────────────────────────────────────────────────────
     *
     * PRICE IMPACT:
     *   Large swaps relative to reserves move the price significantly.
     *   A swap of 10% of reserveIn causes ~10% price impact.
     *   This is "slippage" — why minOut matters.
     */
    function swap(
        address tokenIn,
        uint256 amountIn,
        uint256 minOut
    ) external nonReentrant returns (uint256 amountOut) {
        // ── Checks ──────────────────────────────────────────────────
        if (amountIn == 0) revert ZeroAmount();

        // Determine direction: A→B or B→A
        // We use a boolean rather than an enum to save gas (1 SLOAD = bool comparison)
        bool aToB = tokenIn == address(tokenA);
        if (!aToB && tokenIn != address(tokenB)) revert InvalidToken();

        // Load the relevant reserves and token references.
        // Using a tuple unpacking here avoids multiple SLOAD opcodes.
        (uint256 reserveIn, uint256 reserveOut, IERC20 tIn, IERC20 tOut) = aToB
            ? (reserveA, reserveB, tokenA, tokenB)
            : (reserveB, reserveA, tokenB, tokenA);

        // ── Constant-product swap formula (Uniswap V2) ──────────────
        // Step 1: Apply 0.3% fee to input amount (multiply by 997)
        uint256 amountInWithFee = amountIn * 997;

        // Step 2: Calculate output using x*y=k invariant
        // numerator   = reserveOut × amountIn × 997
        // denominator = reserveIn × 1000 + amountIn × 997
        amountOut = (reserveOut * amountInWithFee) / (reserveIn * 1000 + amountInWithFee);

        // ── Slippage check ──────────────────────────────────────────
        // minOut protects against:
        //   1. Front-running (MEV bots sandwiching your transaction)
        //   2. Pool state changes between simulation and execution
        if (amountOut < minOut) revert SlippageExceeded();
        if (amountOut == 0) revert InsufficientOutput();

        // ── Pull input tokens from caller ────────────────────────────
        // Must happen before reserve update (we're adding tokens to the pool)
        if (!tIn.transferFrom(msg.sender, address(this), amountIn)) revert TransferFailed();

        // ── Effects: update reserves ─────────────────────────────────
        // Update BEFORE the outgoing transfer (CEI).
        // reserveIn increases by full amountIn (fee stays in pool).
        // reserveOut decreases by amountOut.
        if (aToB) {
            reserveA += amountIn;
            reserveB -= amountOut;
        } else {
            reserveB += amountIn;
            reserveA -= amountOut;
        }

        // ── Interaction: send output tokens to caller ─────────────────
        // External call comes LAST. Reserves are already updated.
        if (!tOut.transfer(msg.sender, amountOut)) revert TransferFailed();

        emit Swapped(msg.sender, tokenIn, amountIn, amountOut);
    }

    // ──────────────────────────────────────────────────────────────────
    //  VIEW / PURE HELPERS (read-only, no gas on external calls)
    // ──────────────────────────────────────────────────────────────────

    /**
     * @notice Simulate a swap to preview output without executing.
     *         UIs call this to show the user how much they'll receive.
     * @param tokenIn   Token being sold (tokenA or tokenB address)
     * @param amountIn  Amount being sold
     * @return Output amount after 0.3% fee
     */
    function getAmountOut(address tokenIn, uint256 amountIn)
        external view returns (uint256)
    {
        bool aToB = tokenIn == address(tokenA);
        (uint256 rIn, uint256 rOut) = aToB ? (reserveA, reserveB) : (reserveB, reserveA);

        // If pool is empty, output is 0 (no division by zero)
        if (rIn == 0 || rOut == 0) return 0;

        uint256 fee = amountIn * 997;
        return (rOut * fee) / (rIn * 1000 + fee);
    }

    /**
     * @notice Current price of 1 tokenA expressed in tokenB.
     *         Returns an 18-decimal fixed-point number.
     *
     * WHY 1e18?
     * Solidity can't return decimals. We multiply by 1e18 as a
     * "fixed-point" encoding. The frontend divides by 1e18 to display.
     * e.g. if reserveB=200 and reserveA=100, price = 2.0 → returns 2e18
     */
    function priceAInB() external view returns (uint256) {
        if (reserveA == 0) return 0;
        return (reserveB * 1e18) / reserveA;
    }

    /**
     * @notice Current price of 1 tokenB expressed in tokenA (18-decimal FP).
     */
    function priceBInA() external view returns (uint256) {
        if (reserveB == 0) return 0;
        return (reserveA * 1e18) / reserveB;
    }

    /**
     * @notice How much tokenA and tokenB you would receive for burning lpAmount LP tokens.
     *         Used by the UI to show users their position value before removing.
     */
    function getLiquidityValue(uint256 lpAmount)
        external view returns (uint256 outA, uint256 outB)
    {
        uint256 total = totalSupply();
        if (total == 0) return (0, 0);
        outA = (lpAmount * reserveA) / total;
        outB = (lpAmount * reserveB) / total;
    }

    // ──────────────────────────────────────────────────────────────────
    //  INTERNAL: BABYLONIAN SQUARE ROOT
    // ──────────────────────────────────────────────────────────────────

    /**
     * @dev Integer square root using the Babylonian (Newton's) method.
     *      Used to compute the geometric mean for first-deposit LP minting.
     *
     * ALGORITHM:
     *   Start with an initial guess z = y (overestimate).
     *   Iteratively refine: x = (y/z + z) / 2
     *   When x >= z, we've converged (x is one step past the minimum).
     *   Return z (the last value where x < z, i.e. the floor).
     *
     * CONVERGENCE: O(log log y) iterations — extremely fast in practice.
     * For y = 2^256, this converges in about 128 iterations worst case,
     * but typically far fewer because the initial guess is close.
     *
     * This is the exact sqrt implementation used by Uniswap V2.
     * See: https://github.com/Uniswap/v2-core/blob/master/contracts/libraries/Math.sol
     *
     * EDGE CASES:
     *   y == 0 → returns 0 (the else branch falls through with z = 0)
     *   y == 1, 2, 3 → returns 1 (handled by the `else if` branch)
     *   y >= 4 → handled by the Babylonian loop
     */
    function _sqrt(uint256 y) internal pure returns (uint256 z) {
        if (y > 3) {
            z = y;
            uint256 x = y / 2 + 1; // Initial guess: half of y (+1 to avoid div by zero)
            while (x < z) {
                z = x;
                x = (y / x + x) / 2; // Babylonian refinement step
            }
            // When x >= z, z is the floor(sqrt(y))
        } else if (y != 0) {
            z = 1; // sqrt(1) = sqrt(2) = sqrt(3) = 1 (integer floor)
        }
        // y == 0: z = 0 (default uint256 value)
    }
}
