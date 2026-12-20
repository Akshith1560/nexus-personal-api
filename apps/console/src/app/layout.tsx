import "./globals.css";
export const metadata = {
  title: "Nexus · Personal API",
  description: "Manage your API, presence and collections.",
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
