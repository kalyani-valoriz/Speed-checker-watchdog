import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Site Speed Watchdog',
  description: 'Daily PageSpeed Insights monitoring, history charts, and regression warnings',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
