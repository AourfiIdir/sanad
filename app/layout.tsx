import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin", "latin-ext"],
});

const materialSymbols = localFont({
  src: "./fonts/material-symbols-outlined.woff2",
  variable: "--font-material-symbols",
  weight: "400",
  display: "block",
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: "Sanad – Entraide Fortimel pour les patients atteints de cancer",
  description:
    "Plateforme algérienne de transport solidaire pour le Fortimel, dédiée aux patients atteints de cancer.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      suppressHydrationWarning
      className={`${figtree.variable} ${materialSymbols.variable} h-full scroll-smooth antialiased`}
    >
      <body suppressHydrationWarning className="min-h-full flex flex-col bg-background text-on-background">
        {children}
      </body>
    </html>
  );
}
