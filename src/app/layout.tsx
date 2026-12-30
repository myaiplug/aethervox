import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AetherVox — Luxury Voice Lab",
  description: "Free premium real-time voice changer & soundboard. Built for games.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#050507] text-[#e8e8ec]">
        {children}
      </body>
    </html>
  );
}
