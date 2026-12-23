import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Loader2,
  Mail,
  Phone,
  User,
  Building2,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  AlertCircle,
  CreditCard
} from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

const loadRazorpayScript = () =>
  new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

const QuickPlanCheckout = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [company, setCompany] = useState('');
  const [loadingLookup, setLoadingLookup] = useState(false);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');
  const [matchedVendor, setMatchedVendor] = useState(null);
  const [isNewVendorFlow, setIsNewVendorFlow] = useState(false);
  const [plan, setPlan] = useState(null);
  const [paymentSuccess, setPaymentSuccess] = useState(false);

  useEffect(() => {
    const trimmed = email.trim();
    const atParts = trimmed.split('@');
    if (atParts.length !== 2 || !atParts[0] || atParts[1].length < 2) {
      setMatchedVendor(null);
      setIsNewVendorFlow(false);
      setPlan(null);
      setError('');
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setError('');
        setLoadingLookup(true);
        const res = await axios.post(`${API_BASE}/plans/public-lookup-vendor`, {
          email: trimmed
        });
        setMatchedVendor(res.data.vendor || null);
        setIsNewVendorFlow(!res.data.found);
        setPlan(res.data.plan);
      } catch (err) {
        setMatchedVendor(null);
        setIsNewVendorFlow(false);
        setPlan(null);
        setError(err.response?.data?.message || 'Unable to verify plan right now.');
      } finally {
        setLoadingLookup(false);
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [email]);

  const handlePayNow = async () => {
    if (!plan || (!matchedVendor && !isNewVendorFlow)) return;
    if (isNewVendorFlow && (!name.trim() || !phone.trim() || !email.trim())) {
      setError('Please enter Name, Mobile Number, and Email to register & buy.');
      return;
    }
    setError('');

    try {
      setPaying(true);
      const orderRes = await axios.post(`${API_BASE}/plans/public-razorpay-order`, {
        vendorId: matchedVendor?._id || null,
        planId: plan._id
      });

      const { order, keyId } = orderRes.data;

      const sdkLoaded = await loadRazorpayScript();
      if (!sdkLoaded || !window.Razorpay) {
        setError('Razorpay SDK failed to load. Please check your internet connection.');
        setPaying(false);
        return;
      }

      const options = {
        key: keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'Logistics Scanner',
        description: `${plan.name} (50 Past Enquiries)`,
        order_id: order.id,
        prefill: {
          name: name || matchedVendor?.name || '',
          email: matchedVendor?.email || email,
          contact: phone || matchedVendor?.phone || ''
        },
        theme: { color: '#0066FF' },
        handler: async (response) => {
          try {
            const verifyRes = await axios.post(`${API_BASE}/plans/public-razorpay-verify`, {
              ...response,
              vendorId: matchedVendor?._id || null,
              planId: plan._id,
              name: name.trim(),
              email: email.trim(),
              phone: phone.trim(),
              company: company.trim()
            });
            if (verifyRes.data?.success) {
              if (verifyRes.data.vendor) {
                setMatchedVendor(verifyRes.data.vendor);
              }
              setPaymentSuccess(true);
            }
          } catch (vErr) {
            setError(vErr.response?.data?.message || 'Payment verification failed.');
          } finally {
            setPaying(false);
          }
        },
        modal: {
          ondismiss: () => setPaying(false)
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to initiate payment.');
      setPaying(false);
    }
  };

  const basePrice = plan?.price || 449;
  const gstAmount = Math.round((basePrice * 18) / 100);
  const totalAmount = basePrice + gstAmount;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-blue-50/40 pt-28 pb-16 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="bg-white rounded-3xl shadow-xl border border-slate-100 overflow-hidden">
          {/* Header Banner */}
          <div className="bg-gradient-to-r from-[#0B1E43] to-[#0066FF] p-6 sm:p-8 text-white">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-black uppercase tracking-wider mb-3">
              <Sparkles size={13} />
              Special Vendor Offer
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              50 Past Enquiries Pack — ₹449
            </h1>
            <p className="text-xs sm:text-sm text-blue-100 font-medium mt-1.5">
              Unlock & accept up to 50 verified freight enquiries instantly. Enter your registered vendor email to activate.
            </p>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {paymentSuccess ? (
              <div className="text-center py-8 space-y-4">
                <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 size={36} />
                </div>
                <h2 className="text-2xl font-black text-slate-900">Plan Activated Successfully!</h2>
                <p className="text-sm text-slate-600 max-w-md mx-auto">
                  Your <strong>{plan?.name || '50 Past Enquiries Pack'}</strong> is now active for{' '}
                  <strong>{matchedVendor?.company || matchedVendor?.email}</strong>.
                </p>
                <Link
                  to="/vendor-auth"
                  className="inline-flex items-center gap-2 px-6 py-3 bg-[#0066FF] hover:bg-blue-700 text-white text-xs font-black uppercase tracking-wider rounded-xl shadow-md transition-all"
                >
                  <span>Go to Vendor Dashboard</span>
                  <ArrowRight size={15} />
                </Link>
              </div>
            ) : (
              <>
                {error && (
                  <div className="bg-rose-50 border border-rose-200 text-rose-700 p-3.5 rounded-2xl text-xs font-bold flex items-center gap-2">
                    <AlertCircle size={16} className="shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {/* Step 1: Vendor Details Form */}
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">Your Name</label>
                      <div className="relative">
                        <User size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Enter your name"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:border-[#0066FF]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">Mobile Number</label>
                      <div className="relative">
                        <Phone size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="tel"
                          placeholder="+91 9876543210"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:border-[#0066FF]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">Company Name (Optional)</label>
                      <div className="relative">
                        <Building2 size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Enter company name"
                          value={company}
                          onChange={(e) => setCompany(e.target.value)}
                          className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:border-[#0066FF]"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center justify-between">
                      <span>Vendor Email <span className="text-rose-500">*</span></span>
                      {loadingLookup && (
                        <span className="text-[11px] font-bold text-[#0066FF] inline-flex items-center gap-1">
                          <Loader2 size={12} className="animate-spin" /> Checking...
                        </span>
                      )}
                    </label>
                    <div className="relative">
                      <Mail size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="email"
                        required
                        placeholder="vendor@company.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:border-[#0066FF]"
                      />
                    </div>
                  </div>
                </div>

                {/* Step 2: Matched or New Vendor Details + Pay Button */}
                {(matchedVendor || isNewVendorFlow) && plan && (
                  <div className="space-y-4 pt-4 border-t border-slate-100 animate-in fade-in duration-200">
                    {matchedVendor ? (
                      <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700">
                            Matched Vendor Account
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                            Verified
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-sm font-black text-slate-900">
                          <Building2 size={16} className="text-emerald-600" />
                          <span>{matchedVendor.company || matchedVendor.name}</span>
                        </div>
                        <div className="text-xs text-slate-600 font-semibold flex flex-wrap gap-x-4 gap-y-1">
                          <span>Email: {matchedVendor.email}</span>
                          <span>Mobile: {matchedVendor.phone || 'N/A'}</span>
                          {matchedVendor.city && <span>Location: {matchedVendor.city}, {matchedVendor.country}</span>}
                        </div>
                      </div>
                    ) : (
                      <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-4 space-y-1.5">
                        <span className="text-[10px] font-black uppercase tracking-wider text-blue-700">
                          New Vendor Registration + Plan Activation
                        </span>
                        <p className="text-xs text-slate-700 font-semibold">
                          Your vendor account will be automatically registered &amp; activated with this plan upon payment.
                        </p>
                      </div>
                    )}

                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2 text-xs">
                      <div className="flex justify-between font-bold text-slate-600">
                        <span>{plan.name} (50 Enquiries)</span>
                        <span>₹{basePrice}</span>
                      </div>
                      <div className="flex justify-between font-bold text-slate-600">
                        <span>GST (18%)</span>
                        <span>₹{gstAmount}</span>
                      </div>
                      <div className="flex justify-between text-sm font-black text-[#0B1E43] pt-2 border-t border-slate-200">
                        <span>Total Payable</span>
                        <span className="text-[#0066FF]">₹{totalAmount}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handlePayNow}
                      disabled={paying}
                      className="w-full py-3.5 bg-gradient-to-r from-[#0066FF] to-[#00b2fe] hover:opacity-95 text-white text-xs font-black uppercase tracking-wider rounded-xl shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {paying ? <Loader2 size={16} className="animate-spin" /> : <CreditCard size={16} />}
                      <span>{paying ? 'Opening Payment...' : `Pay ₹${totalAmount} & Activate Plan`}</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default QuickPlanCheckout;
