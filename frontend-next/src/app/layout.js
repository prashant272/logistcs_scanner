import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import Providers from '@/components/Providers';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-display',
});

export const metadata = {
  title: {
    default: 'Logistics Scanner — Global Freight Rates, Verified Forwarders & Shipping Marketplace',
    template: '%s | Logistics Scanner',
  },
  description:
    'Compare live Ocean, Air, Land (FTL/PTL) freight rates, connect with verified freight forwarders & CHA agents, and book shipments globally on Logistics Scanner.',
  keywords: [
    'freight forwarding',
    'ocean freight rates',
    'air cargo',
    'FTL PTL trucking',
    'customs clearance CHA',
    'logistics marketplace India',
  ],
  openGraph: {
    title: 'Logistics Scanner — Global Freight Rates & Verified Forwarders',
    description:
      'Instant freight quotes, verified logistics partners, and AI-powered shipping assistance.',
    type: 'website',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={plusJakarta.variable}>
      <body className={`${plusJakarta.className} antialiased`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
