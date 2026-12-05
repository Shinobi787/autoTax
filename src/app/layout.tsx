import type { Metadata } from "next";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/source-code-pro/400.css";
import "./globals.css";
export const metadata: Metadata = {
  title: "autoTax — Exception Resolution",
  description:
    "Independent concept prototype for Masters India. Synthetic data only.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
