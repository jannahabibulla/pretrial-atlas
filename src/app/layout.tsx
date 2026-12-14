import type { Metadata } from "next";
import { Geist, Geist_Mono, Source_Serif_4 } from "next/font/google";
import { SiteHeader } from "@/components/SiteHeader";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const serif = Source_Serif_4({ variable: "--font-serif", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Pretrial Atlas — Pretrial Oversight",
  description:
    "An AI-powered oversight platform for pretrial justice: state law and official statistics, monitored court sources, and investigations of uploaded institutional data for patterns, changes and disparities.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${serif.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-rule text-xs text-ink-3 px-6 py-5">
          Pretrial Atlas provides legal information and public court data, not legal advice. Figures link to the
          official report they come from; figures extracted automatically from new reports are labeled until reviewed.
        </footer>
      </body>
    </html>
  );
}
