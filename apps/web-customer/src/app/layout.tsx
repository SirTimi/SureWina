import type { Metadata } from 'next';
import { AppHeaderSwitcher } from '@/components/app-header-switcher';
import { SiteFooter } from '@/components/site-footer';
import './globals.css';

export const metadata: Metadata = {
  title: 'SureWina - Win items, or take the cash.',
  description:
    'A licensed raffle in Nigeria. Win items worth set amounts in daily and weekend draws, or take the cash equivalent. Every draw can be checked.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col bg-paper text-ink-950 antialiased">
        <AppHeaderSwitcher />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}