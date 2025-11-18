import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Gappy - Gap-time Activities in Japan',
  description: 'Discover 15-120 minute activities for tourists in Japan',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
