import type { Metadata } from 'next';
import { Be_Vietnam_Pro } from 'next/font/google';
import { I18nProvider } from '@/lib/i18n';
import './globals.css';

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
});

export const metadata: Metadata = {
  title: 'SmartOCR XLA — Digital Image Processing & AI OCR',
  description:
    'Bilingual web application for from-scratch Digital Image Processing (XLA Chapters 1–7) and Vietnamese/English AI Vision OCR.',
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
      </body>
    </html>
  );
}
