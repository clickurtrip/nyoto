import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Toaster } from '@/components/toast';
import { APP_NAME, APP_URL } from '@/lib/config';

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: { default: `${APP_NAME}: personal wedding invitations for every guest`, template: `%s · ${APP_NAME}` },
  description:
    'Send every wedding guest an invitation with their own name on it, over WhatsApp. Upload your guest list, see who opened it and who is coming.',
  openGraph: { siteName: APP_NAME, type: 'website' },
};

export const viewport: Viewport = { themeColor: '#2a0f3d', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preload" as="font" type="font/woff2" crossOrigin="anonymous" href="/fonts/hind-latin-400-normal.woff2" />
        <link rel="preload" as="font" type="font/woff2" crossOrigin="anonymous" href="/fonts/rozha-one-latin-400-normal.woff2" />
      </head>
      <body className="min-h-dvh antialiased">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
