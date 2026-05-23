import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "蓝创-短篇创作工作台",
  description: "创作工作台",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="h-full antialiased">
      <body className="h-full flex flex-col">{children}</body>
    </html>
  );
}
