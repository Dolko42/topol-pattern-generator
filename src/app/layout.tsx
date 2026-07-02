import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Corner — Rectangle Pattern Generator",
  description:
    "Generate brutalist, pixel-like compositions of rectangles that touch only at their corners. Clean SVG export.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="font-mono antialiased">{children}</body>
    </html>
  );
}
