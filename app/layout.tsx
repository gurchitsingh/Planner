import type { Metadata, Viewport } from 'next';
import { Anek_Gurmukhi } from 'next/font/google';
import './globals.css';

const anek = Anek_Gurmukhi({ subsets: ['latin', 'gurmukhi'], axes: ['wdth'], variable: '--font' });

export const metadata: Metadata = {
  title: 'Planner 2027',
  description: 'Daily points and goals for 2027',
  appleWebApp: { capable: true, title: 'Planner', statusBarStyle: 'black-translucent' },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#0b0c0d' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={anek.variable}><body>{children}</body></html>;
}
