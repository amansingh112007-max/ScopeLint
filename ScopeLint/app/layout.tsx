import "./globals.css";
import "./workspace.css";
import "./showcase.css";
export const metadata = {
  title: "ScopeLint · Requirements review",
  description:
    "Review client requests, resolve scope gaps and prepare an evidence-backed brief.",
  icons: { icon: "/favicon.svg" },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
