import { Plus_Jakarta_Sans } from 'next/font/google';
import Script from 'next/script';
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
  icons: {
    icon: '/logo.png',
    shortcut: '/logo.png',
    apple: '/logo.png',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={plusJakarta.variable}>
      <body className={`${plusJakarta.className} antialiased`}>
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-R464RPT64E"
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'G-R464RPT64E');
          `}
        </Script>
        <Script id="meta-pixel" strategy="afterInteractive">
          {`
            !function(f,b,e,v,n,t,s)
            {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
            n.callMethod.apply(n,arguments):n.queue.push(arguments)};
            if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
            n.queue=[];t=b.createElement(e);t.async=!0;
            t.src=v;s=b.getElementsByTagName(e)[0];
            s.parentNode.insertBefore(t,s)}(window, document,'script',
            'https://connect.facebook.net/en_US/fbevents.js');
            fbq('init', '1516909787105105');
            fbq('track', 'PageView');
          `}
        </Script>
        <noscript>
          <img
            height="1"
            width="1"
            style={{ display: 'none' }}
            src="https://www.facebook.com/tr?id=1516909787105105&ev=PageView&noscript=1"
            alt=""
          />
        </noscript>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
