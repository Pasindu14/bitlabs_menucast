import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/sonner';

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Bitlabs MenuCast — Your menus. Every screen.",
  description: "Local-first digital signage for restaurants. Manage your media, playlists, screens, and business hours in one place.",
  icons: { icon: '/player/icon.svg' },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full"><TooltipProvider>{children}<Toaster position="bottom-right" richColors /></TooltipProvider></body>
    </html>
  );
}
