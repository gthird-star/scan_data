import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'TKA PDF Extractor - KEK Gresik',
  description: 'Ekstraksi laporan bulanan TKA dari PDF scan ke database & SQL',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
