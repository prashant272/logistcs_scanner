'use client';
import React, { useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '../../context/AuthContext';
import CustomerSidebar from '../../components/customer/CustomerSidebar';
import CustomerHeader from '../../components/customer/CustomerHeader';
import AdBanner from '../../components/shared/AdBanner';
import NavbarAdBanner from '../../components/shared/NavbarAdBanner';

const CustomerDashboard = ({ children }) => {
    const { user, logout } = useAuth();
    const router = useRouter();
    const pathname = usePathname();
    const [isSidebarOpen, setSidebarOpen] = useState(typeof window !== 'undefined' ? window.innerWidth >= 768 : true);

    const handleLogout = () => {
        router.push('/', { replace: true });
        setTimeout(() => {
            logout();
        }, 0);
    };

    const isMainDashboard = pathname === '/customer/dashboard';

    return (
        <div className="w-full h-screen bg-[#f4f7fc] text-slate-800 font-sans flex overflow-hidden">
            
            {/* Mobile Overlay */}
            {isSidebarOpen && (
                <div 
                    className="fixed inset-0 bg-black/50 z-30 md:hidden"
                    onClick={() => setSidebarOpen(false)}
                />
            )}
            
            {/* Customer Sidebar Component */}
            <CustomerSidebar 
                isSidebarOpen={isSidebarOpen} 
                logout={handleLogout} 
            />

            {/* Main Content Wrap */}
            <div className={`flex-1 flex flex-col min-w-0 h-screen overflow-hidden transition-all duration-300 ${isSidebarOpen ? 'md:pl-64' : 'md:pl-20'}`}>
                
                {/* Customer Header Component */}
                <NavbarAdBanner section="customer" />
                <CustomerHeader 
                    isSidebarOpen={isSidebarOpen} 
                    setSidebarOpen={setSidebarOpen} 
                    user={user} 
                    logout={handleLogout} 
                />

                {/* Scrollable Dashboard Body */}
                <main className={`flex-grow overflow-y-auto ${isMainDashboard ? 'p-0 bg-[#F4F7FC]' : 'p-6 md:p-8 space-y-6'}`}>
                    {isMainDashboard ? (
                        children
                    ) : (
                        <div className="w-full space-y-6">
                            {/* Top Ad for this customer tab */}
                            <AdBanner pageUrl={pathname} placement="top" />

                            <div className="flex flex-col lg:flex-row gap-6 items-start w-full">
                                <div className="flex-1 min-w-0 w-full">
                                    {children}
                                </div>
                                {/* Right Sidebar Ad for this customer tab */}
                                <AdBanner pageUrl={pathname} placement="sidebar" />
                            </div>
                        </div>
                    )}
                </main>

            </div>
        </div>
    );
};

export default CustomerDashboard;
