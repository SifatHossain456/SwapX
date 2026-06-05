"use client";
import { ConnectButton } from "@rainbow-me/rainbowkit";

/**
 * Fixed top navbar with:
 * - SwapX logo (gradient icon + "Swap" + purple "X")
 * - Subtitle "AMM · Base Sepolia"
 * - RainbowKit ConnectButton on the right
 *
 * backdrop-blur-xl: glass-morphism effect (blurs content scrolling behind)
 * bg-black/80: semi-transparent black background
 * border-b border-white/10: subtle separator line
 * z-50: ensures navbar sits above all other content
 */
export function Navbar() {
  return (
    <nav className="fixed top-0 left-0 right-0 z-50 border-b border-white/10 bg-black/80 backdrop-blur-xl">
      <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
        {/* Logo */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-600 to-purple-700 flex items-center justify-center font-bold text-white text-sm">
            S
          </div>
          <div>
            <p className="font-bold text-white leading-none">
              Swap<span className="text-violet-400">X</span>
            </p>
            <p className="text-xs text-gray-500">AMM · Base Sepolia</p>
          </div>
        </div>

        {/* Wallet connection — RainbowKit renders the button + modal */}
        <ConnectButton />
      </div>
    </nav>
  );
}
