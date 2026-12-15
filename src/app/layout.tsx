import "./globals.css";
import type { Metadata, Viewport } from "next";
import PwaSetup from "@/components/PwaSetup";

export const metadata: Metadata = {
  title: "CF Fogars Veterans",
  description: "Web oficial del CF Fogars Veterans · Fogars de la Selva",
  metadataBase: new URL(process.env.SITE_URL ?? "https://cffogars.com"),
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "CF Fogars", statusBarStyle: "black-translucent" },
};
export const viewport: Viewport = { themeColor: "#1b5e2a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700;800&family=Barlow:wght@400;500;600;700&display=swap" rel="stylesheet" />
        <link rel="icon" href="/favicon.ico" sizes="32x32" />
        <link rel="icon" href="/icon-512.png" type="image/png" sizes="512x512" />
        <link rel="apple-touch-icon" href="/icon-180.png" />
      </head>
      <body>{children}<PwaSetup /></body>
    </html>
  );
}
