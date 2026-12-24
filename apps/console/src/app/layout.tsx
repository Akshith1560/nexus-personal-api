import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NEXUS · Personal API & Intelligence Console",
  description:
    "Flagship control center for your personal API, live presence, catalog, private Hub, and AI services.",
  openGraph: {
    title: "NEXUS · Personal API & Intelligence Console",
    description:
      "Manage your personal API, scoped keys, collections, private Hub, and AI workflows from one flagship workspace.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "NEXUS · Personal API & Intelligence Console",
    description:
      "Manage your personal API, scoped keys, collections, private Hub, and AI workflows.",
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
