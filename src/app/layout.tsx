import type { Metadata, Viewport } from "next";
import { surprise } from "@/config/surprise";
import "./globals.css";

export const metadata: Metadata = {
  title: surprise.siteTitle,
  description: "เซอร์ไพรส์ปีใหม่ พร้อมพลุ จิ๊กซอภาพ และจดหมาย",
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
