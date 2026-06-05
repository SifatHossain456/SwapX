import type { Metadata } from "next";
import { Providers } from "@/components/Providers";
import { Navbar } from "@/components/Navbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "SwapX — Minimal AMM DEX",
  description: "Swap tokens on Base Sepolia using constant-product AMM",
};

/**
 * RootLayout wraps every page in the app.
 *
 * Providers must be a Client Component (it uses useState for QueryClient).
 * RootLayout itself stays a Server Component — it just renders the shell.
 *
 * pt-16 on <main>: pushes content below the fixed 64px (h-16) navbar.
 */
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-black min-h-screen">
        <Providers>
          <Navbar />
          <main className="pt-16">{children}</main>
        </Providers>
      </body>
    </html>
  );
}
