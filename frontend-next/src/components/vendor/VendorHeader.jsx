'use client';
import React from 'react';
import { useRouter } from 'next/navigation';
import { Menu, Search, LogOut } from 'lucide-react';
import NotificationBell from '../common/NotificationBell';

const VendorHeader = ({ isSidebarOpen, setSidebarOpen, user, logout, searchQuery, setSearchQuery }) => {
    const router = useRouter();

    const vendorTypes = user?.vendorTypes || ['Freight forwarder'];
    const isOnlyPtlFranchise = vendorTypes.length === 1 && vendorTypes.includes('PTL Franchise partner');

    return (
        <header className="relative bg-white border-b border-slate-100 h-20 flex items-center justify-between px-6 md:px-8 z-50 shrink-0">
            {/* Left: Sidebar Toggle and Dashboard Title */}
            <div className="flex items-center gap-4">
                <button
                    onClick={() => setSidebarOpen(!isSidebarOpen)}
                    className="p-2 hover:bg-slate-50 rounded-xl !text-slate-500 transition-colors border border-transparent hover:border-slate-100 cursor-pointer"
                >
                    <Menu size={18} />
                </button>
                <div>
                    <h1 className="text-base font-extrabold !text-[#0B1E43] leading-none tracking-tight">Vendor Dashboard</h1>
                </div>
            </div>

            {/* Right: Actions */}
            <div className="flex items-center gap-4 md:gap-5">


                {/* Notification Bell */}
                {!isOnlyPtlFranchise && <NotificationBell align="left" />}

                {/* Available Wallet Balance */}
                {user?.role === 'vendor' && (
                    <div
                        onClick={() => router.push('/vendor/wallet-ledger')}
                        className={`flex items-center gap-2 px-4 py-2 rounded-xl border cursor-pointer transition-colors hover:shadow-sm ${user.walletBalance && user.walletBalance > 0
                                ? 'bg-emerald-50 border-emerald-100 hover:bg-emerald-100'
                                : (user.preApprovedAmount > 0 
                                    ? 'bg-blue-50 border-blue-100 hover:bg-blue-100'
                                    : 'bg-red-50 border-red-100 hover:bg-red-100')
                            }`}
                        title="Click to view wallet ledger"
                    >
                        <span className="text-[9px] font-black text-slate-550 uppercase tracking-wider">Available Wallet:</span>
                        <span className={`text-[11px] font-black ${user.walletBalance && user.walletBalance > 0 ? 'text-emerald-600' : (user.preApprovedAmount > 0 ? 'text-blue-600' : 'text-red-650')
                            }`}>
                            {user.walletBalance && user.walletBalance > 0 
                                ? `₹${user.walletBalance.toLocaleString('en-IN')}` 
                                : (user.preApprovedAmount > 0 
                                    ? `Upto ₹${user.preApprovedAmount.toLocaleString('en-IN')}` 
                                    : 'Not Approved')}
                        </span>
                    </div>
                )}

                {/* User Avatar */}
                <div className="flex items-center gap-3 pl-3 border-l border-slate-100">
                    <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-[#0066FF]/10 to-[#00b2fe]/10 flex items-center justify-center !text-[#0066FF] font-black text-xl border border-[#0066FF]/20 shadow-sm overflow-hidden">
                        {user?.profilePhoto ? (
                            <img 
                                src={user.profilePhoto.startsWith('http') ? user.profilePhoto : `${process.env.NEXT_PUBLIC_API_BASE_URL.replace('/api', '')}${user.profilePhoto}`} 
                                alt="Profile" 
                                className="w-full h-full object-cover" 
                            />
                        ) : (
                            user?.name ? user.name.charAt(0).toUpperCase() : 'V'
                        )}
                    </div>
                    <div className="hidden sm:flex flex-col">
                        <span className="text-xs font-black !text-slate-800 leading-tight">
                            {user?.name || 'Vendor'}
                        </span>
                        <span className="text-[9px] !text-[#0066FF] font-extrabold tracking-wider uppercase mt-0.5">
                            {user?.company || 'Company Name'}
                        </span>
                    </div>
                </div>

                {/* Vendor Network Button */}
                <button 
                    onClick={() => router.push('/vendor-network')}
                    className="hidden md:block border-2 border-[#0066FF] text-[#0066FF] hover:bg-[#0066FF] hover:text-white text-[11px] font-bold px-4 py-2 rounded-xl transition-all cursor-pointer uppercase tracking-wider"
                >
                    Vendor Network
                </button>

                {/* View Profile Button */}
                <button 
                    onClick={() => router.push('/vendor/view-profile')}
                    className="hidden md:block bg-gradient-to-r from-[#0066FF] to-[#00b2fe] hover:opacity-95 text-white text-[11px] font-bold px-4 py-2.5 rounded-xl transition-all shadow-sm shadow-[#0066FF]/10 cursor-pointer uppercase tracking-wider"
                >
                    Profile
                </button>

                {/* Revert as Admin Button (If Admin Token exists) */}
                {sessionStorage.getItem('adminToken') && (
                    <button
                        onClick={() => {
                            localStorage.removeItem('userToken');
                            window.location.href = '/admin/vendors';
                        }}
                        className="flex items-center gap-1.5 bg-amber-100 text-amber-700 hover:bg-amber-200 text-[11px] font-bold px-4 py-2.5 rounded-xl transition-all shadow-sm cursor-pointer uppercase tracking-wider"
                    >
                        Revert as Admin
                    </button>
                )}

                {/* Logout button */}
                <button
                    onClick={logout}
                    className="flex items-center gap-1.5 text-xs font-bold !text-red-500 hover:bg-red-50 px-3.5 py-2.5 rounded-xl border border-transparent hover:border-red-100 transition-all cursor-pointer"
                >
                    <LogOut size={14} />
                    <span className="hidden sm:inline">Logout</span>
                </button>
            </div>
        </header>
    );
};

export default VendorHeader;
