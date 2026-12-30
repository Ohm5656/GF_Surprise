import type { Metadata, Viewport } from "next";
import { surprise } from "@/config/surprise";
import "./globals.css";

const description = "เค้กเค้กลองเปิดลิ้งค์ดูนะคะ เปิดในไอแพด เปิดเสียงด้วย";

export const metadata: Metadata = {
  title: surprise.siteTitle,
  description,
  openGraph: { title: surprise.siteTitle, description },
  twitter: { card: "summary", title: surprise.siteTitle, description },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#080c29",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  );
}
