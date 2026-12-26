'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import Navbar from '@/components/common/Navbar';
import Footer from '@/components/common/Footer';

export default function PublicShell({ children }) {
  const pathname = usePathname() || '';
  const isDashboard =
    pathname.startsWith('/admin') ||
    pathname.startsWith('/vendor/') ||
    pathname === '/vendor' ||
    pathname.startsWith('/customer') ||
    pathname.startsWith('/rm-login');

  if (isDashboard) {
    return <>{children}</>;
  }

  return (
    <div className="flex flex-col min-h-screen bg-dark-900 text-white font-sans">
      <Navbar />
      <main className="flex-grow">{children}</main>
      <Footer />
    </div>
  );
}
