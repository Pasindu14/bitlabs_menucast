import type { Metadata } from "next";
import { Google_Sans_Flex, Geist_Mono } from "next/font/google";
import "./globals.css";
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/sonner';

const googleSansFlex = Google_Sans_Flex({
  variable: "--font-google-sans-flex",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Bitlabs MenuCast — Your menus. Every screen.",
  description: "Local-first digital signage for restaurants. Manage your media, playlists, screens, and business hours in one place.",
  icons: { icon: '/player/icon.png', apple: '/player/icon.png' },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${googleSansFlex.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full"><TooltipProvider>{children}<Toaster position="bottom-right" richColors /></TooltipProvider></body>
    </html>
  );
}
