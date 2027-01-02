'use client';
import React, { useState, useEffect } from 'react';
import { Menu, X, ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';

const Navbar = () => {
    const [isScrolled, setIsScrolled] = useState(false);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [navbarAds, setNavbarAds] = useState([]);
    const [currentAdIndex, setCurrentAdIndex] = useState(0);
    const [isAdPaused, setIsAdPaused] = useState(false);
    const { user, logout } = useAuth();
    const pathname = usePathname();

    useEffect(() => {
        let mounted = true;
        const fetchNavbarAds = async () => {
            try {
                const res = await api.get(`/ads/active?section=public&pageUrl=${encodeURIComponent(pathname || '/')}`);
                if (mounted && Array.isArray(res.data)) {
                    setNavbarAds(res.data.filter(ad => ad.placement === 'navbar'));
                    setCurrentAdIndex(0);
                }
            } catch (err) {
                console.error('Failed to fetch navbar ads:', err);
            }
        };
        fetchNavbarAds();
        return () => { mounted = false; };
    }, [pathname]);

    useEffect(() => {
        if (navbarAds.length <= 1 || isAdPaused) return;
        const timer = setInterval(() => {
            setCurrentAdIndex(prev => (prev + 1 >= navbarAds.length ? 0 : prev + 1));
        }, 4000);
        return () => clearInterval(timer);
    }, [navbarAds.length, isAdPaused]);

    // Check for admin/RM session
    const adminRole = sessionStorage.getItem('adminRole') || localStorage.getItem('adminRole');
    const adminName = sessionStorage.getItem('adminName') || 'Admin';

    const handleAdminLogout = () => {
        sessionStorage.removeItem('adminToken');
        sessionStorage.removeItem('adminRole');
        sessionStorage.removeItem('adminName');
        sessionStorage.removeItem('adminPermissions');
        localStorage.removeItem('adminRole');
        window.location.href = '/';
    };

    // Check if the current page is the Home page
    const isHomePage = pathname === '/';

    useEffect(() => {
        const handleScroll = () => {
            if (window.scrollY > 50) {
                setIsScrolled(true);
            } else {
                setIsScrolled(false);
            }
        };

        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    // Determine if the navbar should have a white background
    const showWhiteBg = !isHomePage || isScrolled;

    const linkClass = "transition-colors text-xs uppercase tracking-widest font-black !text-black hover:!text-[#0066FF]";

    return (
        <header className="sticky top-0 left-0 w-full z-50 bg-white/95 backdrop-blur-md">
            {navbarAds.length > 0 && (
                <div
                    className="w-full bg-white border-b border-slate-200 overflow-hidden"
                    onMouseEnter={() => setIsAdPaused(true)}
                    onMouseLeave={() => setIsAdPaused(false)}
                >
                    <div className="w-full relative overflow-hidden ">
                        <div
                            className="flex transition-transform duration-700 ease-in-out"
                            style={{ transform: `translateX(-${currentAdIndex * 100}%)` }}
                        >
                            {navbarAds.map((ad, idx) => (
                                <a
                                    key={ad._id || idx}
                                    href={ad.targetUrl || ad.link || '#'}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="w-full flex-shrink-0 block"
                                >
                                    <img
                                        src={ad.imageUrl || ad.headerImageUrl}
                                        alt={ad.headline || ad.title || 'Advertisement'}
                                        loading="eager"
                                        fetchPriority="high"
                                        className="hidden md:block w-full h-[64px] object-contain"
                                    />
                                    <img
                                        src={ad.mobileImageUrl || ad.imageUrl || ad.headerImageUrl}
                                        alt={ad.headline || ad.title || 'Advertisement'}
                                        loading="eager"
                                        fetchPriority="high"
                                        className="block md:hidden w-full h-[56px] sm:h-[64px] object-fill"
                                    />
                                </a>
                            ))}
                        </div>
                        {navbarAds.length > 1 && (
                            <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 flex gap-1.5 z-20">
                                {navbarAds.map((_, idx) => (
                                    <button
                                        key={idx}
                                        onClick={() => setCurrentAdIndex(idx)}
                                        className={`w-2 h-2 rounded-full border border-white transition-all ${idx === currentAdIndex ? 'bg-black' : 'bg-white/80'}`}
                                    />
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
            <nav
                className={`w-full transition-all duration-350 ${showWhiteBg
                        ? 'bg-white/90 backdrop-blur-md border-b border-slate-100 py-3 shadow-sm'
                        : 'bg-transparent border-transparent py-5'
                    }`}
            >
                <div className="container mx-auto px-6 flex justify-between items-center">
                    {/* Logo */}
                    <div className="flex items-center gap-3">
                        <Link href="/" className="flex items-center">
                            <img src="/logo.png" alt="Logistics Scanner Logo" className="h-12 w-auto object-contain" />
                        </Link>
                    </div>

                    {/* Desktop Menu */}
                    <div className="hidden md:flex items-center space-x-6">
                        <Link href="/" className={linkClass}>
                            Home
                        </Link>
                        <Link href="/about" className={linkClass}>
                            About
                        </Link>
                        <Link href="/login" className={linkClass}>
                            Customer
                        </Link>
                        <Link href="/vendor-network" className={linkClass}>
                            Vendor Network Search
                        </Link>
                        <div className="relative group py-2">
                            <span className={`cursor-pointer ${linkClass} flex items-center gap-1`}>
                                Track <ChevronDown size={14} className="group-hover:rotate-180 transition-transform duration-200" />
                            </span>
                            <div className="absolute top-full left-0 mt-1 w-48 bg-white border border-slate-100 shadow-xl rounded-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 flex flex-col overflow-hidden before:absolute before:content-[''] before:w-full before:h-4 before:-top-4 before:left-0">
                                <Link href="/track-ptl" className="px-4 py-3 text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-[#0066FF]">
                                    Track PTL Booking
                                </Link>
                            </div>
                        </div>
                        <Link href="/careers" className={linkClass}>
                            Careers
                        </Link>
                        <Link href="/contact" className={linkClass}>
                            Contact Us
                        </Link>
                    </div>

                    {/* Actions */}
                    <div className="hidden md:flex items-center space-x-4">
                        {user || adminRole ? (
                            <div className="flex items-center gap-4">
                                <Link href={user ? (user.role === 'customer' ? '/customer' : user.role === 'vendor' ? '/vendor' : '/admin') : '/admin/dashboard'}
                                    className={`font-black text-xs uppercase tracking-widest transition-colors ${showWhiteBg ? 'text-gray-950 hover:text-[#0066FF]' : '!text-black hover:!text-[#0066FF]'}`}
                                >
                                    {user ? user.name.split(' ')[0] : adminName.split(' ')[0]}
                                </Link>
                                <button
                                    onClick={user ? logout : handleAdminLogout}
                                    className={`text-xs uppercase tracking-widest cursor-pointer font-black transition-colors ${showWhiteBg
                                            ? 'text-gray-500 hover:text-[#0091d5]'
                                            : '!text-black hover:!text-[#0091d5]'
                                        }`}
                                >
                                    Logout
                                </button>
                            </div>
                        ) : (
                            <div className="flex items-center gap-4">
                                <Link href="/vendor-auth" className="bg-[#0091d5] text-white px-4 py-2  font-bold text-[10px] uppercase tracking-widest hover:bg-black transition-all shadow-md">
                                    Vendor Login / Register
                                </Link>
                            </div>
                        )}
                    </div>

                    {/* Mobile Menu Button */}
                    <div className="md:hidden flex items-center">
                        <button
                            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                            className={`focus:outline-none ${showWhiteBg ? 'text-gray-800' : 'text-white'}`}
                        >
                            {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
                        </button>
                    </div>
                </div>

                {/* Mobile Menu Overlay */}
                {isMobileMenuOpen && (
                    <div className="md:hidden absolute top-full left-0 w-full bg-white/98 backdrop-blur-lg border-b border-gray-200 py-6 flex flex-col items-center space-y-4 shadow-xl">
                        <Link href="/"
                            onClick={() => setIsMobileMenuOpen(false)}
                            className="text-black hover:text-[#0091d5] text-base uppercase tracking-widest font-black"
                        >
                            Home
                        </Link>
                        <Link href="/about"
                            onClick={() => setIsMobileMenuOpen(false)}
                            className="text-black hover:text-[#0091d5] text-base uppercase tracking-widest font-black"
                        >
                            About
                        </Link>
                        <Link href="/login"
                            onClick={() => setIsMobileMenuOpen(false)}
                            className="text-black hover:text-[#0091d5] text-base uppercase tracking-widest font-black"
                        >
                            Customer
                        </Link>
                        <Link href="/vendor-network"
                            onClick={() => setIsMobileMenuOpen(false)}
                            className="text-black hover:text-[#0091d5] text-base uppercase tracking-widest font-black text-center"
                        >
                            Vendor Network Search
                        </Link>
                        <div className="flex flex-col items-center space-y-3 w-full border-y border-slate-100 py-3">
                            <span className="text-black text-base uppercase tracking-widest font-black cursor-default">
                                Track
                            </span>
                            <Link href="/track-ptl"
                                onClick={() => setIsMobileMenuOpen(false)}
                                className="text-slate-500 hover:text-[#0091d5] text-sm font-bold uppercase tracking-wider"
                            >
                                Track PTL Booking
                            </Link>
                        </div>
                        <Link href="/careers"
                            onClick={() => setIsMobileMenuOpen(false)}
                            className="text-gray-800 hover:text-[#0091d5] text-base uppercase tracking-widest font-bold"
                        >
                            Careers
                        </Link>
                        <Link href="/contact"
                            onClick={() => setIsMobileMenuOpen(false)}
                            className="text-gray-800 hover:text-[#0091d5] text-base uppercase tracking-widest font-bold"
                        >
                            Contact Us
                        </Link>

                        {user || adminRole ? (
                            <div className="flex flex-col items-center gap-2 pt-2">
                                <span className="text-gray-950 font-bold text-base">{user ? user.name : adminName}</span>
                                <button onClick={() => { (user ? logout() : handleAdminLogout()); setIsMobileMenuOpen(false); }} className="text-gray-500 hover:text-[#0091d5] text-base uppercase tracking-widest font-bold">Logout</button>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center gap-3 pt-4 w-full px-6">
                                <Link href="/vendor-auth" onClick={() => setIsMobileMenuOpen(false)} className="w-full bg-[#0091d5] text-white text-center py-2.5  font-bold text-xs uppercase tracking-widest hover:bg-black transition-all shadow-md">
                                    Vendor Login / Register
                                </Link>
                            </div>
                        )}
                    </div>
                )}
            </nav>
        </header>
    );
};

export default Navbar;
