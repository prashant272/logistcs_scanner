'use client';
import React, { useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import AdminSidebar from '../../components/admin/AdminSidebar';
import AdminHeader from '../../components/admin/AdminHeader';
import AdBanner from '../../components/shared/AdBanner';

const AdminDashboard = ({ children }) => {
    const router = useRouter();
    const pathname = usePathname();
    const [isSidebarOpen, setSidebarOpen] = useState(typeof window !== 'undefined' ? window.innerWidth >= 768 : true);
    const [searchQuery, setSearchQuery] = useState('');

    const handleLogout = () => {
        const role = sessionStorage.getItem('adminRole');
        sessionStorage.removeItem('adminToken');
        sessionStorage.removeItem('adminRole');
        sessionStorage.removeItem('adminName');
        sessionStorage.removeItem('adminPermissions');
        localStorage.removeItem('adminRole'); // Remove cross-tab popup state
        
        if (role === 'RM') {
            router.push('/rm-login');
        } else {
            router.push('/admin/login');
        }
    };

    return (
        <div className="w-full h-screen bg-[#f4f7fc] text-slate-800 font-sans flex overflow-hidden">
            
            {/* Mobile Overlay */}
            {isSidebarOpen && (
                <div 
                    className="fixed inset-0 bg-black/50 z-30 md:hidden"
                    onClick={() => setSidebarOpen(false)}
                />
            )}
            {/* Sidebar Component */}
            <AdminSidebar 
                isSidebarOpen={isSidebarOpen} 
                logout={handleLogout} 
            />

            {/* Main Content Wrap */}
            <div className={`flex-1 flex flex-col min-w-0 h-screen overflow-hidden transition-all duration-300 ${isSidebarOpen ? 'md:pl-64' : 'md:pl-20'}`}>
                
                {/* Header Component */}
                <AdminHeader 
                    isSidebarOpen={isSidebarOpen} 
                    setSidebarOpen={setSidebarOpen} 
                    logout={handleLogout} 
                    searchQuery={searchQuery} 
                    setSearchQuery={setSearchQuery} 
                />

                {/* Scrollable Dashboard Body */}
                <main className="flex-grow p-6 md:p-8 space-y-6 overflow-y-auto">
                    {/* Automatic Top Ad Banner for admin routes */}
                    <AdBanner pageUrl={pathname} placement="top" />
                    {children}
                </main>

            </div>
        </div>
    );
};

export default AdminDashboard;
