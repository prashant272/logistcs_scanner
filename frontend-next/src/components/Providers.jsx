'use client';

import React from 'react';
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
