import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { NexusProvider } from "../lib/nexus-context";
import { AppShell } from "../components/AppShell";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-inter",
  adjustFontFallback: true,
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  display: "swap",
  variable: "--font-jakarta",
  adjustFontFallback: true,
});

export const metadata: Metadata = {
  title: "NEXUS · Personal API & Intelligence Console",
  description:
    "Live-first Samsung One UI control center for your personal API, scoped keys, catalog, private Hub, and AI workflows.",
  openGraph: {
    title: "NEXUS · Personal API & Intelligence Console",
    description:
      "Live personal operating dashboard for your API, scoped keys, catalog, Personal Hub, and AI services.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${plusJakarta.variable}`}>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <NexusProvider>
          <AppShell>{children}</AppShell>
        </NexusProvider>
      </body>
    </html>
  );
}
