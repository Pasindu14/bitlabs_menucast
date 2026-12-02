import type { Metadata } from "next";
import { Jost, Geist_Mono } from "next/font/google";
import "./globals.css";
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/sonner';
import { t } from '@/i18n';

const sans = Jost({ variable: "--font-sans-flex", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: t.meta.title,
  description: t.meta.description,
  icons: { icon: '/player/icon.png', apple: '/player/icon.png' },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang={t.meta.lang} className={`${sans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full"><TooltipProvider>{children}<Toaster position="bottom-right"/></TooltipProvider></body>
    </html>
  );
}
