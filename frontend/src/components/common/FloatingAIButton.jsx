import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Bot, X, Sparkles, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const VendorAIChatTab = lazy(() => import('../vendor/VendorAIChatTab'));

const GREETING_TEXT = 'Welcome to Logistics Scanner! I am Logistics AI Bot, how can I help you?';

const speakGreeting = (onSuccess) => {
    try {
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(GREETING_TEXT);
        utterance.lang = 'en-IN';
        utterance.rate = 1;
        utterance.pitch = 1;
        utterance.onstart = () => {
            if (onSuccess) onSuccess();
        };
        window.speechSynthesis.speak(utterance);
    } catch {
        // Ignore browser autoplay restrictions
    }
};

const FloatingAIButton = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { user } = useAuth();
    const [showGreeting, setShowGreeting] = useState(false);
    const [dismissed, setDismissed] = useState(() => {
        try {
            return sessionStorage.getItem('aiGreetingDismissed') === 'true';
        } catch {
            return false;
        }
    });
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const hasSpokenRef = useRef(false);
    const pendingSpeakRef = useRef(false);

    useEffect(() => {
        const handleFirstInteraction = () => {
            if (pendingSpeakRef.current && !hasSpokenRef.current && !dismissed) {
                pendingSpeakRef.current = false;
                speakGreeting(() => {
                    hasSpokenRef.current = true;
                });
            }
        };
        window.addEventListener('pointerdown', handleFirstInteraction, { once: true });
        window.addEventListener('keydown', handleFirstInteraction, { once: true });
        return () => {
            window.removeEventListener('pointerdown', handleFirstInteraction);
            window.removeEventListener('keydown', handleFirstInteraction);
        };
    }, [dismissed]);

    useEffect(() => {
        if (dismissed || isDrawerOpen) return;
        try {
            if (sessionStorage.getItem('aiGreetingSpoken') === 'true') return;
        } catch {}

        const timer = setTimeout(() => {
            try {
                sessionStorage.setItem('aiGreetingSpoken', 'true');
            } catch {}
            setShowGreeting(true);
            pendingSpeakRef.current = true;
            speakGreeting(() => {
                hasSpokenRef.current = true;
                pendingSpeakRef.current = false;
            });
        }, 10000);
        return () => clearTimeout(timer);
    }, [dismissed, isDrawerOpen]);

    const isAlreadyOnAI =
        location.pathname === '/ai-assistant' ||
        location.pathname === '/vendor/ai-assistant' ||
        location.pathname === '/customer/ai-assistant';

    if (isAlreadyOnAI) return null;

    const dismissGreeting = () => {
        setShowGreeting(false);
        setDismissed(true);
        try {
            sessionStorage.setItem('aiGreetingDismissed', 'true');
            if ('speechSynthesis' in window) window.speechSynthesis.cancel();
        } catch {}
    };

    const handleOpenAI = () => {
        dismissGreeting();
        if (user?.role === 'vendor') {
            navigate('/vendor/ai-assistant');
            return;
        }
        if (user?.role === 'customer') {
            navigate('/customer/ai-assistant');
            return;
        }
        // Public / Guest: open side chat box instead of full screen
        setIsDrawerOpen(prev => !prev);
    };

    return (
        <>
            {/* Public Side Chat Box (Drawer) */}
            {isDrawerOpen && (
                <div className="fixed bottom-6 right-4 sm:right-8 z-[70] w-[92vw] sm:w-[440px] h-[580px] max-h-[82vh] bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col animate-in fade-in slide-in-from-bottom-4 duration-200">
                    <div className="flex items-center justify-between px-4 py-2.5 bg-gradient-to-r from-[#0B1E43] to-[#0066FF] text-white shrink-0">
                        <div className="flex items-center gap-2">
                            <Bot size={18} />
                            <span className="text-xs font-black tracking-wide">Logistics AI Assistant</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setIsDrawerOpen(false)}
                            aria-label="Close AI chat"
                            className="p-1 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
                        >
                            <X size={16} />
                        </button>
                    </div>
                    <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
                        <Suspense
                            fallback={
                                <div className="flex-1 flex items-center justify-center">
                                    <Loader2 className="w-6 h-6 animate-spin text-[#0066FF]" />
                                </div>
                            }
                        >
                            <VendorAIChatTab isCompact />
                        </Suspense>
                    </div>
                </div>
            )}

            {/* Floating AI Button + 10s Greeting Bubble (hidden while drawer is open so it never overlaps Send button) */}
            {!isDrawerOpen && (
            <div className="fixed bottom-[102px] right-8 z-50 flex items-center gap-3">
                {showGreeting && !dismissed && !isDrawerOpen && (
                    <div
                        onClick={handleOpenAI}
                        className="relative max-w-[260px] bg-white border border-blue-200 shadow-xl shadow-blue-900/10 rounded-2xl px-4 py-3 cursor-pointer hover:border-blue-400 transition-all animate-in fade-in slide-in-from-right-4 duration-300"
                    >
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                dismissGreeting();
                            }}
                            aria-label="Close AI greeting"
                            className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-slate-800 text-white flex items-center justify-center hover:bg-slate-900 shadow-sm cursor-pointer"
                        >
                            <X size={11} />
                        </button>
                        <div className="flex items-start gap-2.5">
                            <div className="w-7 h-7 rounded-xl bg-blue-50 text-[#0066FF] flex items-center justify-center shrink-0 mt-0.5">
                                <Sparkles size={14} />
                            </div>
                            <p className="text-[11.5px] font-bold text-slate-800 leading-snug">
                                Welcome to <span className="text-[#0066FF] font-black">Logistics Scanner</span>! I am Logistics AI Bot, how can I help you?
                            </p>
                        </div>
                        <div className="absolute top-1/2 -right-1.5 -translate-y-1/2 w-3 h-3 bg-white border-r border-t border-blue-200 rotate-45"></div>
                    </div>
                )}

                <button
                    type="button"
                    onClick={handleOpenAI}
                    aria-label="Open Logistics AI Bot"
                    className="bg-gradient-to-tr from-[#0066FF] to-[#00b2fe] hover:opacity-95 text-white w-14 h-14 flex items-center justify-center rounded-full shadow-lg shadow-[#0066FF]/40 transition-all duration-300 transform hover:-translate-y-1 hover:scale-105 group cursor-pointer relative"
                >
                    {isDrawerOpen ? <X size={24} /> : <Bot size={26} />}
                    {!isDrawerOpen && (
                        <span className="absolute -top-1 -right-1 px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black uppercase shadow-sm">
                            AI
                        </span>
                    )}
                    {!showGreeting && !isDrawerOpen && (
                        <div className="absolute right-full mr-4 px-3 py-1.5 bg-slate-800 text-white text-xs font-semibold rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none whitespace-nowrap shadow-lg">
                            Logistics AI Bot
                            <div className="absolute top-1/2 -right-1 -translate-y-1/2 w-2 h-2 bg-slate-800 transform rotate-45"></div>
                        </div>
                    )}
                </button>
            </div>
            )}
        </>
    );
};

export default FloatingAIButton;
