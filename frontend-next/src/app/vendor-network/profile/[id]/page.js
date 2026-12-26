import VendorPublicProfile from '@/views/public/VendorPublicProfile';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000/api';
const SITE_URL = 'https://www.logisticsscanner.com';

async function fetchVendor(id) {
  try {
    const res = await fetch(`${API_BASE}/vendors/public/${id}`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.vendor || data?.data || data || null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const vendor = await fetchVendor(id);

  const vendorName = vendor?.company || vendor?.name || 'Verified Freight Forwarder';
  const country = vendor?.country || 'India';
  const currentUrl = `${SITE_URL}/vendor-network/profile/${vendor?.slug || id}`;
  const coverImage = vendor?.coverImage || vendor?.logo || `${SITE_URL}/logo.png`;
  const description =
    vendor?.metaDescription ||
    `${vendorName} is a verified freight forwarding and logistics company in ${country} offering Sea Freight, Air Freight, Warehousing, Customs Clearance, Land Transport and global logistics solutions. Compare freight rates and connect directly through Logistics Scanner.`;

  const isApproved = vendor ? vendor.status === 'approved' || vendor.isVerified !== false : true;

  return {
    title: vendor?.metaTitle || `${vendorName} | Verified Freight Forwarder in ${country} | Logistics Scanner`,
    description,
    keywords: vendor?.metaKeywords || [
      vendorName,
      `${vendorName} Logistics`,
      `Freight Forwarder ${country}`,
      `Shipping Company ${country}`,
      `Sea Freight ${country}`,
      `Air Freight ${country}`,
      `Warehouse ${country}`,
      `CHA ${country}`,
      'Import Export Logistics',
      'Freight Rates',
      'Global Logistics',
      'Logistics Scanner',
    ],
    authors: [{ name: 'Logistics Scanner' }],
    robots: isApproved
      ? {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            'max-image-preview': 'large',
            'max-snippet': -1,
            'max-video-preview': -1,
          },
        }
      : { index: false, follow: false },
    alternates: {
      canonical: vendor?.canonicalUrl || currentUrl,
      languages: {
        en: currentUrl,
      },
    },
    openGraph: {
      type: 'profile',
      title: vendor?.ogTitle || `${vendorName} | Freight Forwarder in ${country}`,
      description: vendor?.ogDescription || description,
      url: currentUrl,
      siteName: 'Logistics Scanner',
      locale: 'en_US',
      images: [
        {
          url: vendor?.ogImage || coverImage,
          alt: vendorName,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: vendor?.twitterTitle || `${vendorName} | Logistics Scanner`,
      description: vendor?.twitterDescription || description,
      images: [vendor?.twitterImage || coverImage],
    },
  };
}

export default async function VendorProfilePage({ params }) {
  const { id } = await params;
  const vendor = await fetchVendor(id);

  const vendorName = vendor?.company || vendor?.name || 'Verified Freight Forwarder';
  const country = vendor?.country || 'India';
  const currentUrl = `${SITE_URL}/vendor-network/profile/${vendor?.slug || id}`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': ['Organization', 'LocalBusiness'],
        name: vendorName,
        url: currentUrl,
        address: {
          '@type': 'PostalAddress',
          addressLocality: vendor?.city || '',
          addressCountry: country,
        },
      },
      {
        '@type': 'ProfilePage',
        mainEntity: {
          '@type': 'Organization',
          name: vendorName,
          url: currentUrl,
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'Vendor Network', item: `${SITE_URL}/vendor-network` },
          { '@type': 'ListItem', position: 3, name: `${country} Freight Forwarders`, item: `${SITE_URL}/vendor-network` },
          { '@type': 'ListItem', position: 4, name: vendorName, item: currentUrl },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: `Is ${vendorName} a verified logistics company?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: `Yes, ${vendorName} is a verified freight forwarder and logistics partner listed on Logistics Scanner.`,
            },
          },
          {
            '@type': 'Question',
            name: `What services does ${vendorName} provide?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: `${vendorName} provides Sea Freight, Air Freight, Land Transport, Warehousing, and Customs Clearance services.`,
            },
          },
          {
            '@type': 'Question',
            name: `Can I request freight rates online from ${vendorName}?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: `Yes, you can compare rates and send a direct freight enquiry to ${vendorName} on Logistics Scanner.`,
            },
          },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <VendorPublicProfile />
    </>
  );
}
