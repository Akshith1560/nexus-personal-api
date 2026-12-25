import type { Metadata } from "next";
import "./globals.css";
import { NexusProvider } from "../lib/nexus-context";
import { AppShell } from "../components/AppShell";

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
    <html lang="en">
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
