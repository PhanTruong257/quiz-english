import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TOEIC Vocab Quiz — ETS 2026 Test 01",
  description: "Trắc nghiệm & Flashcard ôn từ vựng TOEIC ETS 2026 Test 01",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="antialiased">{children}</body>
    </html>
  );
}
