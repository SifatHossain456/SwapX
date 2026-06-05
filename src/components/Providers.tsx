"use client";
import "@rainbow-me/rainbowkit/styles.css";
import { RainbowKitProvider, darkTheme } from "@rainbow-me/rainbowkit";
import { WagmiProvider } from "wagmi";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { wagmiConfig } from "@/lib/wagmi";
import { useState } from "react";

/**
 * Providers wraps the entire app with the required context providers:
 *
 * 1. WagmiProvider  — makes wagmi hooks (useAccount, useWriteContract, etc.)
 *                     available throughout the component tree.
 *
 * 2. QueryClientProvider — TanStack Query powers wagmi's data fetching.
 *    useState ensures a single QueryClient instance per session (not recreated
 *    on re-renders), which is required by the library.
 *
 * 3. RainbowKitProvider — provides the <ConnectButton> and wallet modal.
 *    We use darkTheme with a violet accent to match the UI.
 */
export function Providers({ children }: { children: React.ReactNode }) {
  // Create QueryClient once per component lifetime (not on every render)
  const [queryClient] = useState(() => new QueryClient());

  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider
          theme={darkTheme({ accentColor: "#7c3aed", borderRadius: "large" })}
        >
          {children}
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
