import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Advance Technology | Marketplace",
  description: "Advance Technology Marketplace. Shop from verified sellers.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
