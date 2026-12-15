import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SmartOCR XLA',
  description: 'SmartOCR XLA Web App',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
