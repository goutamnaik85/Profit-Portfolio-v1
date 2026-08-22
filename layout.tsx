import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Goutam Portfolio - Trading Tracker',
  description: 'Glossy Modern Trading Performance Tracker',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased">
        <div className="mesh-bg" />
        {children}
      </body>
    </html>
  );
}
