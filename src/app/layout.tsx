import type { Metadata, Viewport } from 'next';
import { Be_Vietnam_Pro } from 'next/font/google';
import { I18nProvider } from '@/lib/i18n';
import { PwaRegistrar } from '@/components/pwa/PwaRegistrar';
import './globals.css';

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#2563eb',
};

export const metadata: Metadata = {
  title: 'SmartOCR XLA — Digital Image Processing & AI OCR',
  description:
    'Bilingual web application for from-scratch Digital Image Processing (XLA Chapters 1–7) and Vietnamese/English AI Vision OCR.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'SmartOCR',
  },
  icons: {
    icon: '/icons/icon-192.png',
    apple: '/icons/apple-touch-icon.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={beVietnamPro.variable}>
      <body className="min-h-screen bg-slate-50 font-sans text-slate-900 antialiased dark:bg-slate-950 dark:text-slate-100">
        <I18nProvider>{children}</I18nProvider>
        <PwaRegistrar />
      </body>
    </html>
  );
}
