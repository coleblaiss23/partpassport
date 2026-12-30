import type { ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Logo from "@/components/Logo";
import { VaultProvider } from "@/components/VaultProvider";
import { Analytics } from "@/components/Analytics";

const grotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-grotesk",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
  title: { default: "SerialAV", template: "%s | SerialAV" },
  description:
    "Deterministic OCR pipeline, AVL enforcement, FAA UPN cross-reference, and chain-of-custody ledger for aircraft parts.",
  openGraph: {
    title: "SerialAV",
    description:
      "Release certificate control and signed custody ledgers for MROs and repair stations.",
    type: "website",
    siteName: "SerialAV",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  // Draft, pending counsel review — company identity comes from env in production.
  const company = process.env.NEXT_PUBLIC_COMPANY_NAME?.trim() || "SerialAV";
  const contact = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim();

  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${grotesk.variable} ${mono.variable}`}
    >
      <body className="bg-pp-bg font-sans text-pp-text antialiased">
        <VaultProvider>
          <Navbar />
          {children}
          <footer className="border-t border-pp-border px-6 py-12 md:px-12">
            <div className="flex flex-col gap-10 md:flex-row md:items-end md:justify-between">
              <div>
                <Logo size={32} />
                <p className="mt-4 max-w-sm text-sm leading-relaxed text-pp-muted">
                  Cryptographic record integrity for release certificates and custody ledgers. Not an
                  airworthiness determination.
                </p>
                <p className="mt-3 text-xs text-pp-muted">
                  {company}
                  {contact ? (
                    <>
                      {" · "}
                      <a href={`mailto:${contact}`} className="hover:text-pp-secondary">
                        {contact}
                      </a>
                    </>
                  ) : null}
                </p>
              </div>
              <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-pp-secondary">
                <Link href="/about" className="hover:text-pp-text">
                  About
                </Link>
                <Link href="/developers" className="hover:text-pp-text">
                  Developers
                </Link>
                <Link href="/pricing" className="hover:text-pp-text">
                  Pricing
                </Link>
                <Link href="/how-signing-works" className="hover:text-pp-text">
                  How signing works
                </Link>
                <Link href="/login" className="hover:text-pp-text">
                  Login
                </Link>
                <Link href="/legal" className="hover:text-pp-text">
                  Legal
                </Link>
                <Link href="/terms" className="hover:text-pp-text">
                  Terms
                </Link>
                <Link href="/privacy" className="hover:text-pp-text">
                  Privacy
                </Link>
                <Link
                  href="/admin"
                  className="text-pp-muted hover:text-pp-secondary"
                  title="Owner dashboard (password protected)"
                >
                  Dash
                </Link>
              </nav>
            </div>
          </footer>
          <Analytics />
        </VaultProvider>
      </body>
    </html>
  );
}
