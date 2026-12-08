import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Huddling",
  description: "불안할 때 3개만 넘겨 보고 하던 일로 돌아가요.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
