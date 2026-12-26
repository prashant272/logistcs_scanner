'use client';

import { usePathname } from 'next/navigation';
import AdminDashboard from '@/views/admin/AdminDashboard';

export default function AdminLayout({ children }) {
  const pathname = usePathname();
  if (pathname === '/admin/login') {
    return <>{children}</>;
  }
  return <AdminDashboard>{children}</AdminDashboard>;
}
