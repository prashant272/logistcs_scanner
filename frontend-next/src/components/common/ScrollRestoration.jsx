'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

const ScrollRestoration = () => {
    const { pathname } = useLocation();

    useEffect(() => {
        window.scrollTo(0, 0);
    }, [pathname]);

    return null;
};

export default ScrollRestoration;
