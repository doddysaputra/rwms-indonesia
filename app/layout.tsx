import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'PT. Bani Ismail Indonesia — Sistem Rekrutmen & Manajemen Tenaga Kerja',
  description:
    'RWMS Indonesia — Recruitment & Workforce Management. Rekrutmen Terukur, Talent Pool Siap Pakai, & Penempatan Akurat.',
  icons: {
    icon: '/logo-bii.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-[#FDF8F3] text-[#3B261D] antialiased selection:bg-[#E2A97E]/40 selection:text-[#3B261D]">
        {children}
      </body>
    </html>
  );
}