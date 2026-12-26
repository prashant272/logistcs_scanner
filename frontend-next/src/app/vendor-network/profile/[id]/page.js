import VendorPublicProfile from '@/views/public/VendorPublicProfile';

export const metadata = {
  title: 'Vendor Profile',
  description: 'View verified logistics partner profile, services, and request a freight quote.',
};

export default function VendorProfilePage() {
  return <VendorPublicProfile />;
}
