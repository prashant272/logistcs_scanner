'use client';

import React, { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import api from '../../api/axios';

export default function NavbarAdBanner({ section = 'public' }) {
  const [navbarAds, setNavbarAds] = useState([]);
  const [currentAdIndex, setCurrentAdIndex] = useState(0);
  const [isAdPaused, setIsAdPaused] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    let mounted = true;
    const fetchNavbarAds = async () => {
      try {
        const res = await api.get(`/ads/active?section=${encodeURIComponent(section)}&pageUrl=${encodeURIComponent(pathname || '/')}`);
        if (mounted && Array.isArray(res.data)) {
          setNavbarAds(res.data.filter((ad) => ad.placement === 'navbar'));
          setCurrentAdIndex(0);
        }
      } catch (err) {
        console.error('Failed to fetch navbar ads:', err);
      }
    };
    fetchNavbarAds();
    return () => {
      mounted = false;
    };
  }, [section, pathname]);

  useEffect(() => {
    if (navbarAds.length <= 1 || isAdPaused) return;
    const timer = setInterval(() => {
      setCurrentAdIndex((prev) => (prev + 1 >= navbarAds.length ? 0 : prev + 1));
    }, 4000);
    return () => clearInterval(timer);
  }, [navbarAds.length, isAdPaused]);

  if (navbarAds.length === 0) return null;

  return (
    <div
      className="w-full shrink-0 bg-white border-b border-slate-200 overflow-hidden"
      onMouseEnter={() => setIsAdPaused(true)}
      onMouseLeave={() => setIsAdPaused(false)}
    >
      <div className="w-full relative overflow-hidden">
        <div
          className="flex transition-transform duration-700 ease-in-out"
          style={{ transform: `translateX(-${currentAdIndex * 100}%)` }}
        >
          {navbarAds.map((ad, idx) => (
            <a
              key={ad._id || idx}
              href={ad.targetUrl || ad.linkUrl || ad.link || '#'}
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
                className={`w-2 h-2 rounded-full border border-white transition-all ${
                  idx === currentAdIndex ? 'bg-black' : 'bg-white/80'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
