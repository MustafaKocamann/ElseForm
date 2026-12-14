import type { ReactNode } from "react";
import type { Viewport } from "next";
import "./globals.css";

export const metadata = { title: "ElseForm" };
export const viewport: Viewport = {
  interactiveWidget: "resizes-content",
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
