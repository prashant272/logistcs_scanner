'use client';

import React, { useEffect } from 'react';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from '@/context/AuthContext';
import { SocketProvider } from '@/context/SocketContext';
import { CartProvider } from '@/context/CartContext';
import { LocationProvider } from '@/services/LocationService';
import { PricingProvider } from '@/services/PricingService';
import { EnquiryProvider } from '@/services/EnquiryService';
import FloatingAIButton from '@/components/common/FloatingAIButton';
import WhatsAppButton from '@/components/common/WhatsAppButton';
import PublicShell from '@/components/PublicShell';

export default function Providers({ children }) {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!localStorage.getItem('migrated_next_v1')) {
      localStorage.setItem('migrated_next_v1', '1');
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then((regs) => {
          regs.forEach((r) => r.unregister());
        });
      }
      if ('caches' in window) {
        caches.keys().then((names) => {
          names.forEach((n) => caches.delete(n));
        });
      }
    }
  }, []);

  return (
    <AuthProvider>
      <SocketProvider>
        <LocationProvider>
          <PricingProvider>
            <EnquiryProvider>
              <CartProvider>
                <Toaster position="top-right" />
                <PublicShell>{children}</PublicShell>
                <FloatingAIButton />
                <WhatsAppButton />
              </CartProvider>
            </EnquiryProvider>
          </PricingProvider>
        </LocationProvider>
      </SocketProvider>
    </AuthProvider>
  );
}
