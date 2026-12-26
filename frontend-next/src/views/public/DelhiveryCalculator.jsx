'use client';
import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { useRouter } from 'next/navigation';
import Navbar from '../../components/common/Navbar';
import { useAuth } from '../../context/AuthContext';
import { MapPin, Info, ArrowRight, Loader2, Box, Truck, Search, CheckCircle, X, Download, Building, FileText, Phone, Mail } from 'lucide-react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import InvoiceDocument from '../../components/common/InvoiceDocument';
import useSEO from '../../hooks/useSEO';
import { useEnquiries } from '../../services/EnquiryService';

const COUNTRY_CODES = [
    { code: '+91', country: 'IN' },
    { code: '+1', country: 'US' },
    { code: '+44', country: 'UK' },
    { code: '+971', country: 'AE' },
    { code: '+65', country: 'SG' },
    { code: '+86', country: 'CN' }
];

const DelhiveryCalculator = ({ isDashboard = false }) => {
    useSEO({
        title: 'Shipping Rate Calculator | Estimate Your Freight Costs',
        description: 'Calculate your shipping costs instantly with our freight rate calculator. Get accurate estimates for your cargo transportation with Logistics Scanner.',
        keywords: 'logistics scanner, freight rate comparison, shipping rates online, logistics platform India, freight forwarding services'
    });

    const { user } = useAuth();
    const router = useRouter();
    const { createEnquiry, submissionStatus: enquiryStatus, setSubmissionStatus: setEnquiryStatus } = useEnquiries();
    
    // Broadcast Modal States
    const [isBroadcastModalOpen, setIsBroadcastModalOpen] = useState(false);
    const [guestName, setGuestName] = useState('');
    const [guestCompany, setGuestCompany] = useState('');
    const [guestGst, setGuestGst] = useState('');
    const [guestCommodity, setGuestCommodity] = useState('');
    const [guestMessage, setGuestMessage] = useState('');
    const [guestTargetPrice, setGuestTargetPrice] = useState('');
    const [guestAttachment, setGuestAttachment] = useState(null);
    const [guestPhoneCode, setGuestPhoneCode] = useState('+91');
    const [guestPhone, setGuestPhone] = useState('');
    const [guestEmail, setGuestEmail] = useState('');
    const [showSuccessModal, setShowSuccessModal] = useState(false);

    // Auto-fill if user is logged in
    useEffect(() => {
        if (user) {
            setGuestName(user.name || '');
            setGuestCompany(user.company || user.name || '');
            setGuestEmail(user.email || '');
            if (user.phone) {
                // simple parse if phone has code
                setGuestPhone(user.phone.replace('+91', '').trim());
            }
        }
    }, [user]);
    
    // Form States
    const [originPin, setOriginPin] = useState('');
    const [destPin, setDestPin] = useState('');
    const [boxes, setBoxes] = useState([{ id: 1, count: 1, l: 35, b: 35, h: 35 }]);
    const [dimensionUnit, setDimensionUnit] = useState('cm');
    const [totalWeight, setTotalWeight] = useState(1);
    const [shipmentAmount, setShipmentAmount] = useState(1000);
    const [paymentMode, setPaymentMode] = useState('Prepaid');
    const [freightMode, setFreightMode] = useState('fop');
    const [insurance, setInsurance] = useState('owner');
    const [dropOff, setDropOff] = useState('no');
    
    // Result States
    const [isLoading, setIsLoading] = useState(false);
    const [rateResult, setRateResult] = useState(null);
    const [error, setError] = useState('');

    // Serviceability States
    const [originData, setOriginData] = useState(null);
    const [destData, setDestData] = useState(null);
    const [originLoading, setOriginLoading] = useState(false);
    const [destLoading, setDestLoading] = useState(false);

    const invoiceRef = useRef(null);
    const [isDownloading, setIsDownloading] = useState(false);
    // Custom Quote States
    const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
    const [markupAmount, setMarkupAmount] = useState('');
    const [markupWithGst, setMarkupWithGst] = useState(false);
    const [customRateResult, setCustomRateResult] = useState(null);

    const handleDownloadInvoice = async () => {
        if (!invoiceRef.current) return;
        setIsDownloading(true);
        try {
            const canvas = await html2canvas(invoiceRef.current, { scale: 2 });
            const imgData = canvas.toDataURL('image/png');
            const pdf = new jsPDF('p', 'mm', 'a4');
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pageHeight = pdf.internal.pageSize.getHeight();
            
            let imgWidth = pdfWidth;
            let imgHeight = (canvas.height * pdfWidth) / canvas.width;
            
            if (imgHeight > pageHeight) {
                const ratio = pageHeight / imgHeight;
                imgHeight = pageHeight;
                imgWidth = imgWidth * ratio;
            }
            
            const xOffset = (pdfWidth - imgWidth) / 2;
            
            pdf.addImage(imgData, 'PNG', xOffset, 0, imgWidth, imgHeight);
            pdf.save(`Freight-Quotation-${Date.now()}.pdf`);
        } catch (error) {
            console.error("Error generating PDF", error);
            alert("Failed to generate PDF. Please try again.");
        } finally {
            setIsDownloading(false);
            setCustomRateResult(null); // Reset after download
        }
    };

    const handleGenerateCustomInvoice = () => {
        if (!rateResult) return;
        
        let markup = parseFloat(markupAmount) || 0;
        let finalMarkup = markup;
        
        if (markup > 0 && markupWithGst) {
            finalMarkup = markup + (markup * 0.18);
        }
        
        if (finalMarkup > 0) {
            const newRate = JSON.parse(JSON.stringify(rateResult));
            newRate.finalPrice += finalMarkup;
            newRate.basePrice += finalMarkup;
            if (newRate.breakup) {
                newRate.breakup.total += finalMarkup;
                if (newRate.breakup.price_breakup) {
                    newRate.breakup.price_breakup.base_freight_charge += finalMarkup;
                }
            }
            setCustomRateResult(newRate);
        } else {
            setCustomRateResult(null);
        }
        
        setIsDownloadModalOpen(false);
        
        setTimeout(() => {
            handleDownloadInvoice();
        }, 300);
    };

    const checkPin = async (pin, setStatus, setLoading) => {
        if (pin.length === 6) {
            setLoading(true);
            try {
                const res = await axios.get(`${process.env.NEXT_PUBLIC_API_BASE_URL}/delhivery/check-serviceability/${pin}`);
                setStatus({ valid: res.data.success || !!res.data.data, data: res.data.data });
            } catch (err) {
                setStatus({ valid: false, error: "Invalid or Unserviceable Pincode" });
            } finally {
                setLoading(false);
            }
        } else {
            setStatus(null);
        }
    };

    useEffect(() => {
        const timeoutId = setTimeout(() => checkPin(originPin, setOriginData, setOriginLoading), 600);
        return () => clearTimeout(timeoutId);
    }, [originPin]);

    useEffect(() => {
        const timeoutId = setTimeout(() => checkPin(destPin, setDestData, setDestLoading), 600);
        return () => clearTimeout(timeoutId);
    }, [destPin]);

    const handleAddBox = () => {
        setBoxes([...boxes, { id: Date.now(), count: 1, l: 35, b: 35, h: 35 }]);
    };

    const updateBox = (id, field, value) => {
        setBoxes(boxes.map(b => b.id === id ? { ...b, [field]: value } : b));
    };

    const handleRemoveBox = (id) => {
        if (boxes.length > 1) {
            setBoxes(boxes.filter(b => b.id !== id));
        }
    };

    const handleCalculate = async () => {
        if (!originPin || !destPin || !totalWeight) {
            setError("Please fill required fields: Origin, Destination, Weight.");
            return;
        }

        setIsLoading(true);
        setError('');
        setRateResult(null);

        try {
            const token = localStorage.getItem('userToken') || sessionStorage.getItem('adminToken');
            
            const multiplier = dimensionUnit === 'inch' ? 2.54 : 1;
            const dimensionsPayload = boxes.map(b => ({
                length_cm: parseFloat(b.l) * multiplier || 10,
                width_cm: parseFloat(b.b) * multiplier || 10,
                height_cm: parseFloat(b.h) * multiplier || 10,
                box_count: parseInt(b.count) || 1
            }));

            const res = await axios.post(`${process.env.NEXT_PUBLIC_API_BASE_URL}/delhivery/estimate`, {
                source_pin: originPin,
                consignee_pin: destPin,
                weight_g: totalWeight * 1000, // API expects grams
                dimensions: dimensionsPayload,
                payment_mode: paymentMode,
                cod_amount: paymentMode === 'COD' ? shipmentAmount : 0,
                shipment_value: shipmentAmount,
                freight_mode: freightMode,
                rov_insurance: insurance === 'delhivery',
                fm_pickup: dropOff === 'no'
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });

            if (res.data.success) {
                setRateResult(res.data);
            } else {
                setError("Failed to fetch rates. Please check pincodes and try again.");
            }
        } catch (err) {
            console.error("Calculation error:", err);
            setError(err.response?.data?.message || "Something went wrong fetching the rate.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleCreateOrder = async () => {
        if (!user) {
            router.push('/login');
            return;
        }
        
        try {
            const token = localStorage.getItem('userToken') || sessionStorage.getItem('adminToken');
            const dimensionsString = boxes.map(b => `${b.l}x${b.b}x${b.h}`).join(',');
            
            const res = await axios.post(`${process.env.NEXT_PUBLIC_API_BASE_URL}/delhivery/book`, {
                origin_pin: originPin,
                dest_pin: destPin,
                weight_g: totalWeight * 1000,
                dimensions: dimensionsString,
                payment_mode: paymentMode,
                cod_amount: paymentMode === 'COD' ? shipmentAmount : 0,
                basePrice: rateResult.basePrice,
                finalPrice: rateResult.finalPrice,
                pickup_address: 'System Generated Pickup',
                drop_address: 'System Generated Drop'
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });

            if (res.data.success) {
                alert("Order Created Successfully! Redirecting to dashboard...");
                router.push(user.role === 'vendor' ? '/vendor/ptl-bookings' : '/customer/ptl-bookings');
            }
        } catch (error) {
            console.error("Booking error", error);
            alert("Failed to create order. Please try again.");
        }
    };

    const handleBroadcastSubmit = async (e) => {
        if (e && e.preventDefault) e.preventDefault();

        setEnquiryStatus('submitting');
        
        const originCity = originData?.data?.pincode_serviceability_data?.[0]?.city || '';
        const destCity = destData?.data?.pincode_serviceability_data?.[0]?.city || '';
        const formattedFromLoc = originCity ? `${originPin} (${originCity})` : originPin;
        const formattedToLoc = destCity ? `${destPin} (${destCity})` : destPin;

        const payload = {
            fromLocation: formattedFromLoc,
            toLocation: formattedToLoc,
            type: 'land',
            truckLoad: 'PTL',
            weightRange: totalWeight.toString(),
            isDirect: true, // Broadcast to all vendors
            
            // Guest / Form Fields
            guestName,
            guestCompany,
            guestGst,
            guestPhone: guestPhone ? `${guestPhoneCode} ${guestPhone}` : '',
            guestEmail,
            commodity: guestCommodity,
            message: guestMessage,
            targetPrice: guestTargetPrice,
            // attachment would be handled if backend supports multipart, assuming base64 or ignored for now if string
        };

        try {
            await createEnquiry(payload);
            setIsBroadcastModalOpen(false);
            setShowSuccessModal(true);
            
            // Reset Form
            setGuestName(user?.name || '');
            setGuestCompany(user?.company || user?.name || '');
            setGuestCommodity('');
            setGuestMessage('');
            setGuestTargetPrice('');
            setGuestAttachment(null);
            setGuestPhone(user?.phone ? user.phone.replace('+91', '').trim() : '');
            setGuestEmail(user?.email || '');
            setGuestGst('');
        } catch (err) {
            console.error('Error broadcasting enquiry:', err);
            alert('Failed to send enquiry. Please try again.');
        } finally {
            setEnquiryStatus('');
        }
    };

    return (
        <div className={`min-h-screen bg-white font-sans text-gray-800 ${!isDashboard ? 'pt-24 pb-12' : ''}`}>
            {!isDashboard && <Navbar />}
            
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 md:mb-10">
                    <div>
                        <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900 tracking-tight">Rate Calculator</h1>
                        <p className="text-gray-500 mt-2 font-medium">Estimate your shipping costs instantly</p>
                    </div>
                    <span className="bg-blue-50 text-blue-700 border border-blue-100 px-4 py-2 rounded-full text-sm font-bold flex items-center gap-2 shadow-sm w-fit">
                        <Truck size={18} className="text-blue-600" /> Delhivery PTL
                    </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    {/* Left Column - Inputs */}
                    <div className="lg:col-span-8 space-y-6">
                        {/* Pincode Card */}
                        <div className="bg-white rounded-2xl p-6 md:p-8 shadow-[0_4px_20px_rgb(0,0,0,0.05)] border border-gray-200 transition-all hover:shadow-[0_8px_30px_rgb(0,0,0,0.08)]">
                            <h2 className="text-lg md:text-xl font-extrabold text-gray-900 mb-6 flex items-center gap-2">
                                <MapPin className="text-blue-600" size={24} /> Location Details
                            </h2>
                            <div className="flex flex-col md:flex-row items-start gap-6">
                                <div className="flex-1 w-full">
                                    <div className="relative group">
                                        <div className="absolute left-4 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.4)]"></div>
                                        <input 
                                            type="text" 
                                            maxLength="6"
                                            placeholder="Origin Pincode"
                                            value={originPin}
                                            onChange={(e) => setOriginPin(e.target.value.replace(/\D/g, ''))}
                                            className={`w-full pl-11 pr-16 py-4 bg-gray-50/50 border ${originData ? (originData.valid ? 'border-green-400 focus:ring-green-500/20' : 'border-red-400 focus:ring-red-500/20') : 'border-gray-200 focus:border-blue-500 focus:ring-blue-500/20'} rounded-xl focus:outline-none focus:ring-4 font-semibold text-gray-800 tracking-wide transition-all`}
                                        />
                                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-400 uppercase tracking-wider bg-white px-2 py-1 rounded-md shadow-sm border border-gray-100">Origin</span>
                                    </div>
                                    <div className="mt-3 text-xs min-h-[40px] px-1">
                                        {originLoading && <span className="text-blue-500 flex items-center gap-1.5 font-medium"><Loader2 size={14} className="animate-spin" /> Verifying...</span>}
                                        {!originLoading && originData?.valid === true && (
                                            <div className="bg-green-50/50 p-2 rounded-lg border border-green-100">
                                                <span className="text-gray-600 font-semibold block mb-1">
                                                    {originData.data?.pincode_serviceability_data?.[0]?.city || 'Delhi'}, {originData.data?.pincode_serviceability_data?.[0]?.state || 'Delhi'}
                                                </span>
                                                <div className="text-green-700 flex items-center gap-1.5 font-bold">
                                                    <CheckCircle size={14} /> Serviceable
                                                </div>
                                            </div>
                                        )}
                                        {!originLoading && originData?.valid === false && (
                                            <span className="text-red-600 font-semibold flex items-center gap-1.5 bg-red-50 p-2 rounded-lg"><Info size={14} /> {originData.error || 'Pincode not serviceable'}</span>
                                        )}
                                    </div>
                                </div>
                                
                                <div className="hidden md:flex flex-col items-center justify-center mt-6">
                                    <div className="w-10 h-0.5 bg-gradient-to-r from-transparent via-gray-300 to-transparent"></div>
                                </div>
                                
                                <div className="flex-1 w-full">
                                    <div className="relative group">
                                        <div className="absolute left-4 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.4)]"></div>
                                        <input 
                                            type="text" 
                                            maxLength="6"
                                            placeholder="Destination Pincode"
                                            value={destPin}
                                            onChange={(e) => setDestPin(e.target.value.replace(/\D/g, ''))}
                                            className={`w-full pl-11 pr-16 py-4 bg-gray-50/50 border ${destData ? (destData.valid ? 'border-green-400 focus:ring-green-500/20' : 'border-red-400 focus:ring-red-500/20') : 'border-gray-200 focus:border-blue-500 focus:ring-blue-500/20'} rounded-xl focus:outline-none focus:ring-4 font-semibold text-gray-800 tracking-wide transition-all`}
                                        />
                                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-400 uppercase tracking-wider bg-white px-2 py-1 rounded-md shadow-sm border border-gray-100">Dest</span>
                                    </div>
                                    <div className="mt-3 text-xs min-h-[40px] px-1">
                                        {destLoading && <span className="text-blue-500 flex items-center gap-1.5 font-medium"><Loader2 size={14} className="animate-spin" /> Verifying...</span>}
                                        {!destLoading && destData?.valid === true && (
                                            <div className="bg-green-50/50 p-2 rounded-lg border border-green-100">
                                                <span className="text-gray-600 font-semibold block mb-1">
                                                    {destData.data?.pincode_serviceability_data?.[0]?.city || 'Delhi'}, {destData.data?.pincode_serviceability_data?.[0]?.state || 'Delhi'}
                                                </span>
                                                <div className="text-green-700 flex items-center gap-1.5 font-bold">
                                                    <CheckCircle size={14} /> Serviceable
                                                </div>
                                            </div>
                                        )}
                                        {!destLoading && destData?.valid === false && (
                                            <span className="text-red-600 font-semibold flex items-center gap-1.5 bg-red-50 p-2 rounded-lg"><Info size={14} /> {destData.error || 'Pincode not serviceable'}</span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Box Details Card */}
                        <div className="bg-white rounded-2xl p-6 md:p-8 shadow-[0_4px_20px_rgb(0,0,0,0.05)] border border-gray-200 transition-all hover:shadow-[0_8px_30px_rgb(0,0,0,0.08)]">
                            <h2 className="text-lg md:text-xl font-extrabold text-gray-900 mb-6 flex items-center gap-2">
                                <Box className="text-blue-600" size={24} /> Shipment Details
                            </h2>
                            <div className="space-y-4">
                                {boxes.map((box, index) => (
                                    <div key={box.id} className="relative flex flex-col sm:flex-row sm:items-end gap-4 bg-white p-4 sm:p-5 sm:pr-20 rounded-xl border-2 border-gray-100 transition-all hover:border-blue-200 hover:shadow-md">
                                        {/* Box Number Indicator */}
                                        <div className="absolute -top-3 -left-3 bg-blue-100 text-blue-700 font-black w-8 h-8 rounded-full flex items-center justify-center border-2 border-white shadow-sm z-10 text-xs">
                                            #{index + 1}
                                        </div>
                                        <div className="w-full sm:w-28 mt-2 sm:mt-0">
                                            <label className="block text-[11px] font-bold text-gray-500 mb-2 uppercase tracking-wider">Count</label>
                                            <input type="number" min="1" value={box.count} onChange={e => updateBox(box.id, 'count', e.target.value)} className="w-full bg-gray-50 border-2 border-gray-100 rounded-lg px-3 sm:px-4 py-3 text-sm font-bold text-gray-800 focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all" />
                                        </div>
                                        <div className="flex-1">
                                            <label className="block text-[11px] font-bold text-gray-500 mb-2 uppercase tracking-wider">Dimensions (L × B × H)</label>
                                            <div className="flex items-center gap-1 sm:gap-2">
                                                <input type="number" value={box.l} onChange={e => updateBox(box.id, 'l', e.target.value)} placeholder="L" className="w-full min-w-0 bg-gray-50 border-2 border-gray-100 rounded-lg px-1 sm:px-2 py-3 text-sm sm:text-base font-bold text-gray-800 focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 text-center transition-all" />
                                                <span className="text-gray-300 font-bold text-sm sm:text-base">×</span>
                                                <input type="number" value={box.b} onChange={e => updateBox(box.id, 'b', e.target.value)} placeholder="B" className="w-full min-w-0 bg-gray-50 border-2 border-gray-100 rounded-lg px-1 sm:px-2 py-3 text-sm sm:text-base font-bold text-gray-800 focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 text-center transition-all" />
                                                <span className="text-gray-300 font-bold text-sm sm:text-base">×</span>
                                                <input type="number" value={box.h} onChange={e => updateBox(box.id, 'h', e.target.value)} placeholder="H" className="w-full min-w-0 bg-gray-50 border-2 border-gray-100 rounded-lg px-1 sm:px-2 py-3 text-sm sm:text-base font-bold text-gray-800 focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 text-center transition-all" />
                                                <select 
                                                    value={dimensionUnit}
                                                    onChange={(e) => setDimensionUnit(e.target.value)}
                                                    className="bg-gray-100 text-gray-700 font-bold px-1 sm:px-2 py-3 rounded-lg text-xs sm:text-sm border-2 border-gray-200 focus:outline-none focus:border-blue-500 cursor-pointer"
                                                >
                                                    <option value="cm">cm</option>
                                                    <option value="inch">inch</option>
                                                </select>
                                            </div>
                                        </div>
                                        {boxes.length > 1 && (
                                            <button 
                                                onClick={() => handleRemoveBox(box.id)}
                                                className="absolute top-4 right-4 sm:top-auto sm:bottom-4 p-2.5 text-red-500 bg-red-50 border-2 border-red-100 hover:text-white hover:bg-red-500 hover:border-red-500 hover:shadow-lg hover:shadow-red-500/20 rounded-xl transition-all"
                                                title="Remove Box"
                                            >
                                                <X size={20} strokeWidth={3} />
                                            </button>
                                        )}
                                    </div>
                                ))}
                                <button onClick={handleAddBox} className="w-full py-4 border-2 border-dashed border-gray-200 rounded-xl text-blue-600 font-bold hover:bg-blue-50 hover:border-blue-300 transition-all text-sm flex items-center justify-center gap-2">
                                    <Box size={16} /> Add Another Box Type
                                </button>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8 pt-8 border-t-2 border-gray-100">
                                <div>
                                    <label className="block text-sm font-bold text-gray-800 mb-2">Total Actual Weight</label>
                                    <div className="relative">
                                        <input type="number" value={totalWeight} onChange={e => setTotalWeight(e.target.value)} className="w-full bg-white border-2 border-gray-200 rounded-xl pl-5 pr-14 py-4 focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 font-bold text-gray-900 text-lg transition-all" />
                                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-gray-500 bg-gray-50 px-2 py-1 rounded border border-gray-200">kg</span>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-gray-800 mb-2">Shipment Value</label>
                                    <div className="relative">
                                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-bold text-gray-500">₹</span>
                                        <input type="number" value={shipmentAmount} onChange={e => setShipmentAmount(e.target.value)} className="w-full bg-white border-2 border-gray-200 rounded-xl pl-10 pr-5 py-4 focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 font-bold text-gray-900 text-lg transition-all" />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Options Card */}
                        <div className="bg-white rounded-2xl p-6 md:p-8 shadow-[0_4px_20px_rgb(0,0,0,0.05)] border border-gray-200 space-y-8 transition-all hover:shadow-[0_8px_30px_rgb(0,0,0,0.08)]">
                            <div>
                                <h3 className="text-sm font-bold text-gray-900 mb-4 uppercase tracking-wide">Payment Mode</h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <label className={`flex items-center gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${paymentMode === 'Prepaid' ? 'border-blue-600 bg-blue-50/50 shadow-sm' : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50'}`}>
                                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${paymentMode === 'Prepaid' ? 'border-blue-600' : 'border-gray-300 bg-white'}`}>
                                            {paymentMode === 'Prepaid' && <div className="w-2.5 h-2.5 rounded-full bg-blue-600" />}
                                        </div>
                                        <input type="radio" name="pay_mode" checked={paymentMode === 'Prepaid'} onChange={() => setPaymentMode('Prepaid')} className="hidden" />
                                        <span className={`text-sm font-bold ${paymentMode === 'Prepaid' ? 'text-blue-900' : 'text-gray-700'}`}>Prepaid</span>
                                    </label>
                                    <label className={`flex items-center gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${paymentMode === 'COD' ? 'border-blue-600 bg-blue-50/50 shadow-sm' : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50'}`}>
                                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${paymentMode === 'COD' ? 'border-blue-600' : 'border-gray-300 bg-white'}`}>
                                            {paymentMode === 'COD' && <div className="w-2.5 h-2.5 rounded-full bg-blue-600" />}
                                        </div>
                                        <input type="radio" name="pay_mode" checked={paymentMode === 'COD'} onChange={() => setPaymentMode('COD')} className="hidden" />
                                        <span className={`text-sm font-bold ${paymentMode === 'COD' ? 'text-blue-900' : 'text-gray-700'}`}>Collect on Delivery (COD)</span>
                                    </label>
                                </div>
                            </div>
                            
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-8 border-t-2 border-gray-100">
                                <div>
                                    <h3 className="text-sm font-bold text-gray-900 mb-4 uppercase tracking-wide">Freight</h3>
                                    <div className="space-y-3">
                                        <label className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${freightMode === 'fop' ? 'border-blue-600 bg-blue-50/50' : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50'}`}>
                                            <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center transition-all ${freightMode === 'fop' ? 'border-blue-600' : 'border-gray-300 bg-white'}`}>
                                                {freightMode === 'fop' && <div className="w-2 h-2 rounded-full bg-blue-600" />}
                                            </div>
                                            <input type="radio" name="freight" checked={freightMode === 'fop'} onChange={() => setFreightMode('fop')} className="hidden" />
                                            <span className={`text-sm font-bold ${freightMode === 'fop' ? 'text-blue-900' : 'text-gray-700'}`}>Freight on Pickup</span>
                                        </label>
                                        <label className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${freightMode === 'fod' ? 'border-blue-600 bg-blue-50/50' : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50'}`}>
                                            <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center transition-all ${freightMode === 'fod' ? 'border-blue-600' : 'border-gray-300 bg-white'}`}>
                                                {freightMode === 'fod' && <div className="w-2 h-2 rounded-full bg-blue-600" />}
                                            </div>
                                            <input type="radio" name="freight" checked={freightMode === 'fod'} onChange={() => setFreightMode('fod')} className="hidden" />
                                            <span className={`text-sm font-bold ${freightMode === 'fod' ? 'text-blue-900' : 'text-gray-700'}`}>Freight on Delivery</span>
                                        </label>
                                    </div>
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-gray-900 mb-4 uppercase tracking-wide">Insurance</h3>
                                    <div className="space-y-3">
                                        <label className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${insurance === 'owner' ? 'border-blue-600 bg-blue-50/50' : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50'}`}>
                                            <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center transition-all ${insurance === 'owner' ? 'border-blue-600' : 'border-gray-300 bg-white'}`}>
                                                {insurance === 'owner' && <div className="w-2 h-2 rounded-full bg-blue-600" />}
                                            </div>
                                            <input type="radio" name="ins" checked={insurance === 'owner'} onChange={() => setInsurance('owner')} className="hidden" />
                                            <span className={`text-sm font-bold ${insurance === 'owner' ? 'text-blue-900' : 'text-gray-700'}`}>Owner's Risk</span>
                                        </label>
                                        <label className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${insurance === 'delhivery' ? 'border-blue-600 bg-blue-50/50' : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50'}`}>
                                            <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center transition-all ${insurance === 'delhivery' ? 'border-blue-600' : 'border-gray-300 bg-white'}`}>
                                                {insurance === 'delhivery' && <div className="w-2 h-2 rounded-full bg-blue-600" />}
                                            </div>
                                            <input type="radio" name="ins" checked={insurance === 'delhivery'} onChange={() => setInsurance('delhivery')} className="hidden" />
                                            <span className={`text-sm font-bold ${insurance === 'delhivery' ? 'text-blue-900' : 'text-gray-700'}`}>Carrier Insurance</span>
                                        </label>
                                    </div>
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-gray-900 mb-4 uppercase tracking-wide">Handover</h3>
                                    <div className="space-y-3">
                                        <label className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${dropOff === 'no' ? 'border-blue-600 bg-blue-50/50' : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50'}`}>
                                            <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center transition-all ${dropOff === 'no' ? 'border-blue-600' : 'border-gray-300 bg-white'}`}>
                                                {dropOff === 'no' && <div className="w-2 h-2 rounded-full bg-blue-600" />}
                                            </div>
                                            <input type="radio" name="drop" checked={dropOff === 'no'} onChange={() => setDropOff('no')} className="hidden" />
                                            <span className={`text-sm font-bold ${dropOff === 'no' ? 'text-blue-900' : 'text-gray-700'}`}>Doorstep Pickup</span>
                                        </label>
                                        <label className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${dropOff === 'yes' ? 'border-blue-600 bg-blue-50/50' : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50'}`}>
                                            <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center transition-all ${dropOff === 'yes' ? 'border-blue-600' : 'border-gray-300 bg-white'}`}>
                                                {dropOff === 'yes' && <div className="w-2 h-2 rounded-full bg-blue-600" />}
                                            </div>
                                            <input type="radio" name="drop" checked={dropOff === 'yes'} onChange={() => setDropOff('yes')} className="hidden" />
                                            <span className={`text-sm font-bold ${dropOff === 'yes' ? 'text-blue-900' : 'text-gray-700'}`}>Self Drop</span>
                                        </label>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {error && (
                            <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm font-bold flex items-start gap-3 shadow-sm">
                                <Info className="shrink-0 text-red-500 mt-0.5" size={18} />
                                <div>{error}</div>
                            </div>
                        )}

                        <div className="flex flex-col sm:flex-row gap-4 pt-2">
                            <button 
                                onClick={handleCalculate}
                                disabled={isLoading}
                                className="flex-1 bg-blue-600 text-white px-8 py-4 rounded-xl font-bold hover:bg-blue-700 hover:shadow-lg hover:shadow-blue-600/20 transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed text-lg"
                            >
                                {isLoading ? <><Loader2 className="animate-spin" size={20} /> Calculating...</> : 'Calculate Rates'}
                            </button>
                            <button 
                                onClick={() => window.location.reload()}
                                className="sm:w-32 bg-white border-2 border-gray-200 text-gray-700 px-8 py-4 rounded-xl font-bold hover:bg-gray-50 hover:border-gray-300 transition-all text-lg"
                            >
                                Reset
                            </button>
                        </div>
                    </div>

                    {/* Right Column - Results */}
                    <div className="lg:col-span-4">
                        <div className="sticky top-28">
                            {rateResult ? (
                                <div className="flex flex-col gap-6">
                                    <div className="bg-[#0B1E43] rounded-3xl p-1 overflow-hidden shadow-[0_10px_40px_-10px_rgba(11,30,67,0.4)] transition-all">
                                        <div className="bg-white rounded-[22px] p-6 md:p-8 h-full flex flex-col">
                                        <div className="flex justify-between items-start mb-6">
                                            <div>
                                                <span className="inline-block bg-blue-50 text-blue-600 text-xs font-black px-2.5 py-1 rounded mb-3 uppercase tracking-widest border border-blue-100">
                                                    {rateResult.breakup?.mode || 'Surface Express'}
                                                </span>
                                                <div className="text-4xl font-black text-gray-900 tracking-tight">₹{rateResult.finalPrice?.toLocaleString('en-IN', { minimumFractionDigits: 0 })}</div>
                                                <p className="text-sm font-bold text-green-600 mt-2 flex items-center gap-1.5">
                                                    <Truck size={16} /> 
                                                    {(() => {
                                                        let baseDays = 4;
                                                        if (rateResult.breakup?.tat) {
                                                            baseDays = Number(rateResult.breakup.tat);
                                                        } else if (rateResult.breakup?.expected_delivery_date) {
                                                            const diff = new Date(rateResult.breakup.expected_delivery_date) - new Date();
                                                            baseDays = Math.max(1, Math.ceil(diff / (1000 * 60 * 60 * 24)));
                                                        }
                                                        return `Delivery in ~${baseDays} - ${baseDays + 3} days`;
                                                    })()}
                                                </p>
                                            </div>
                                            <div className="w-14 h-14 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-600/30">
                                                <Truck size={26} />
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-4 text-sm font-bold text-gray-600 bg-gray-50 p-4 rounded-xl mb-6 border border-gray-100">
                                            <div className="flex-1 text-center"><span className="text-gray-400 block text-xs uppercase tracking-wider mb-1">Actual Wt</span> {totalWeight} kg</div>
                                            <div className="w-px h-8 bg-gray-200"></div>
                                            <div className="flex-1 text-center"><span className="text-gray-400 block text-xs uppercase tracking-wider mb-1">Charged Wt</span> {rateResult.breakup?.charged_wt || totalWeight} kg</div>
                                        </div>

                                        <div className="space-y-4 mb-8 border-t border-gray-100 pt-6 flex-1">
                                            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">Price Breakdown</h4>
                                            
                                            {(() => {
                                                const actualInsurance = rateResult.breakup?.price_breakup?.insurance_rov || 0;
                                                const gst = rateResult.breakup?.price_breakup?.gst || 0;
                                                const finalPrice = rateResult.finalPrice || 0;
                                                const baseFreight = finalPrice - actualInsurance - gst;
                                                
                                                // If owner's risk, adjust insurance into freight
                                                const displayFreight = insurance === 'owner' ? baseFreight + actualInsurance : baseFreight;
                                                
                                                return (
                                                    <>
                                                        <div className="flex justify-between items-center">
                                                            <span className="text-gray-600 font-semibold">Base Freight</span>
                                                            <span className="font-bold text-gray-900">
                                                                ₹{displayFreight.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                            </span>
                                                        </div>
                                                        
                                                        {(insurance === 'delhivery' && actualInsurance > 0) && (
                                                            <div className="flex justify-between items-center">
                                                                <span className="text-gray-600 font-semibold">Insurance</span>
                                                                <span className="font-bold text-gray-900">
                                                                    ₹{actualInsurance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                                </span>
                                                            </div>
                                                        )}

                                                        {insurance === 'owner' && (
                                                            <div className="text-[11px] text-red-500 font-medium bg-red-50 p-2 rounded-lg border border-red-100 mt-2">
                                                                Note: You have not selected insurance service, hence the shipment is at your own risk.
                                                            </div>
                                                        )}
                                                    </>
                                                );
                                            })()}

                                            <div className="flex justify-between items-center">
                                                <span className="text-gray-600 font-semibold">GST ({rateResult.breakup?.price_breakup?.gst_percent || 18}%)</span>
                                                <span className="font-bold text-gray-900">
                                                    ₹{(rateResult.breakup?.price_breakup?.gst || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                </span>
                                            </div>
                                            
                                            <div className="flex justify-between items-center text-lg font-black text-gray-900 border-t border-dashed border-gray-200 pt-4 mt-2">
                                                <span>Total Price</span>
                                                <span className="text-blue-600">₹{rateResult.finalPrice?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                            </div>
                                        </div>

                                        <div className="flex flex-col gap-3 mt-auto">
                                            <button
                                                onClick={() => {
                                                    const multiplier = dimensionUnit === 'inch' ? 2.54 : 1;
                                                    const convertedBoxes = boxes.map(b => ({
                                                        ...b,
                                                        l: parseFloat(b.l) * multiplier || 0,
                                                        b: parseFloat(b.b) * multiplier || 0,
                                                        h: parseFloat(b.h) * multiplier || 0
                                                    }));

                                                    router.push(isDashboard ? `/${user?.role || 'customer'}/ptl-calculator/order` : '/ptl-calculator/order', { 
                                                    state: { 
                                                        rateResult, 
                                                        boxes: convertedBoxes, 
                                                        totalWeight, 
                                                        originPin, 
                                                        destPin, 
                                                        paymentMode, 
                                                        shipmentAmount, 
                                                        insurance, 
                                                        dropOff,
                                                        freightMode
                                                    } 
                                                });
                                                }}
                                                className="w-full bg-[#0B1E43] hover:bg-[#152a55] text-white py-4 rounded-xl font-bold text-lg transition-all shadow-lg shadow-[#0B1E43]/20 flex items-center justify-center gap-2"
                                            >
                                                Book Shipment <ArrowRight size={20} />
                                            </button>

                                            <button
                                                onClick={() => {
                                                    if (user?.role === 'vendor') {
                                                        setIsDownloadModalOpen(true);
                                                    } else {
                                                        handleDownloadInvoice();
                                                    }
                                                }}
                                                disabled={isDownloading}
                                                className="w-full bg-blue-50 text-blue-700 border-2 border-blue-200 hover:bg-blue-100 hover:border-blue-300 py-3 rounded-xl font-bold text-md transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
                                            >
                                                {isDownloading ? <><Loader2 className="animate-spin" size={18} /> Generating...</> : <><Download size={18} /> Download Quotation</>}
                                            </button>

                                            <button
                                                onClick={() => setIsBroadcastModalOpen(true)}
                                                disabled={enquiryStatus === 'submitting'}
                                                className="w-full bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-[#0066FF] border border-slate-200 hover:border-slate-300 py-3 rounded-xl font-bold text-[13px] transition-all flex items-center justify-center gap-2 mt-3 shadow-sm disabled:opacity-70 disabled:cursor-not-allowed"
                                            >
                                                {enquiryStatus === 'submitting' ? <><Loader2 className="animate-spin" size={16} /> Broadcasting...</> : <><Search size={16} /> Broadcast Inquiry to Vendors</>}
                                            </button>
                                        </div>
                                        
                                        <div className="bg-slate-50 border border-slate-100 rounded-lg p-3 mt-4">
                                            <p className="text-[11px] text-slate-500 font-medium leading-relaxed text-center">
                                                <strong className="text-slate-700">Note:</strong> The quoted rates are based on the dimensions, weight, and invoice value provided by the customer. Any variation in these details at the time of shipment may lead to a revision of the applicable charges.
                                            </p>
                                        </div>
                                    </div>
                                    </div>
                                    
                                    {/* Market Rate Comparison Section */}
                                    <div className="bg-white rounded-[22px] p-6 md:p-8 border border-gray-200 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
                                        <div className="flex items-center gap-2 mb-4">
                                            <div className="w-1.5 h-1.5 rounded-full bg-[#0066FF]"></div>
                                            <h4 className="text-xs font-black text-gray-800 uppercase tracking-wider">Market Rate Comparison (Estimated)</h4>
                                        </div>
                                        
                                        <div className="grid grid-cols-2 gap-3 mb-4">
                                            {/* Delhivery */}
                                            <div className="bg-white border border-blue-100 rounded-xl p-3 text-center shadow-sm relative overflow-hidden">
                                                <div className="absolute top-0 left-0 w-full h-1 bg-blue-500"></div>
                                                <div className="text-[10px] text-blue-600 font-bold uppercase mb-1">Delhivery</div>
                                                <div className="text-sm font-black text-gray-800">₹{Math.round(rateResult.finalPrice).toLocaleString('en-IN')}</div>
                                            </div>
                                            {/* TCI Freight */}
                                            <div className="bg-white border border-gray-200 rounded-xl p-3 text-center shadow-sm relative overflow-hidden">
                                                <div className="absolute top-0 left-0 w-full h-1 bg-gray-300"></div>
                                                <div className="text-[10px] text-gray-500 font-bold uppercase mb-1">TCI Freight</div>
                                                <div className="text-xs font-black text-gray-800">
                                                    ₹{Math.round(rateResult.finalPrice * 1.10).toLocaleString('en-IN')} - ₹{Math.round(rateResult.finalPrice * 1.12).toLocaleString('en-IN')}
                                                </div>
                                            </div>
                                            {/* VRL Logistics */}
                                            <div className="bg-white border border-gray-200 rounded-xl p-3 text-center shadow-sm relative overflow-hidden">
                                                <div className="absolute top-0 left-0 w-full h-1 bg-gray-300"></div>
                                                <div className="text-[10px] text-gray-500 font-bold uppercase mb-1">VRL Logistics</div>
                                                <div className="text-xs font-black text-gray-800">
                                                    ₹{Math.round(rateResult.finalPrice * 1.22).toLocaleString('en-IN')} - ₹{Math.round(rateResult.finalPrice * 1.25).toLocaleString('en-IN')}
                                                </div>
                                            </div>
                                            {/* Gati */}
                                            <div className="bg-white border border-gray-200 rounded-xl p-3 text-center shadow-sm relative overflow-hidden">
                                                <div className="absolute top-0 left-0 w-full h-1 bg-gray-300"></div>
                                                <div className="text-[10px] text-gray-500 font-bold uppercase mb-1">Gati</div>
                                                <div className="text-xs font-black text-gray-800">
                                                    ₹{Math.round(rateResult.finalPrice * 1.13).toLocaleString('en-IN')} - ₹{Math.round(rateResult.finalPrice * 1.15).toLocaleString('en-IN')}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="bg-green-50/80 border border-green-100 rounded-xl p-4 text-center">
                                            <div className="text-[10px] font-black text-green-700 uppercase tracking-widest mb-1.5">Average Market Rate</div>
                                            <span className="inline-block bg-green-100 text-green-800 font-black px-4 py-1.5 rounded-lg text-sm shadow-sm">
                                                ₹{Math.round(rateResult.finalPrice * 1.1125).toLocaleString('en-IN')} - ₹{Math.round(rateResult.finalPrice * 1.13).toLocaleString('en-IN')}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="bg-white rounded-3xl p-8 border border-gray-200 shadow-sm flex flex-col items-center justify-center text-center min-h-[400px]">
                                    <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center text-gray-300 mb-6 border-4 border-white shadow-md">
                                        <Truck size={32} />
                                    </div>
                                    <h3 className="text-xl font-bold text-gray-900 mb-3">Ready to Ship?</h3>
                                    <p className="text-sm text-gray-500 max-w-[250px] mx-auto leading-relaxed">
                                        Enter your pickup and delivery pincodes along with package details to get instant shipping rates.
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
            
            {/* Hidden Invoice Component for PDF Generation */}
            {rateResult && (
                <InvoiceDocument
                    ref={invoiceRef}
                    rateResult={customRateResult || rateResult}
                    boxes={boxes}
                    totalWeight={totalWeight}
                    originPin={originPin}
                    destPin={destPin}
                    originData={originData?.data?.pincode_serviceability_data?.[0]}
                    destData={destData?.data?.pincode_serviceability_data?.[0]}
                    shipmentAmount={shipmentAmount}
                    user={user}
                    freightMode={freightMode}
                    dimensionUnit={dimensionUnit}
                    insurance={insurance}
                />
            )}

            {/* Custom Download Modal for Vendors */}
            {isDownloadModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-fadeIn">
                    <div className="bg-white rounded-3xl w-full max-w-sm shadow-[0_24px_60px_rgba(11,30,67,0.15)] border border-slate-100 overflow-hidden flex flex-col animate-scaleUp">
                        <div className="flex justify-between items-center p-6 border-b border-slate-100 bg-slate-50/50">
                            <div>
                                <h3 className="text-base font-black text-[#0B1E43] tracking-tight">Download Quotation</h3>
                                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Add your markup fees</p>
                            </div>
                            <button
                                onClick={() => setIsDownloadModalOpen(false)}
                                className="text-slate-400 hover:text-slate-600 cursor-pointer bg-white rounded-full p-1.5 shadow-sm border border-slate-100"
                            >
                                <X size={18} />
                            </button>
                        </div>
                        <div className="p-6 space-y-5">
                            <div className="space-y-1">
                                <label className="block text-[10px] font-black text-slate-900 uppercase tracking-wider">
                                    Markup Amount (₹)
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    placeholder="Enter extra amount..."
                                    value={markupAmount}
                                    onChange={(e) => setMarkupAmount(e.target.value)}
                                    className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold text-slate-900 focus:outline-none focus:border-[#0066FF] transition-all"
                                />
                            </div>
                            
                            <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer transition-all">
                                <input 
                                    type="checkbox" 
                                    checked={markupWithGst}
                                    onChange={(e) => setMarkupWithGst(e.target.checked)}
                                    className="w-4 h-4 rounded text-[#0066FF] focus:ring-[#0066FF]"
                                />
                                <span className="text-sm font-bold text-slate-700">Add 18% GST on Markup</span>
                            </label>

                            <button
                                onClick={handleGenerateCustomInvoice}
                                className="w-full bg-[#0066FF] hover:bg-[#0052cc] text-white py-3 rounded-xl font-bold transition-all shadow-md flex items-center justify-center gap-2"
                            >
                                <Download size={18} /> Generate PDF
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Broadcast Inquiry Modal */}
            {isBroadcastModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-fadeIn overflow-y-auto">
                    <div className="bg-white rounded-3xl w-full max-w-lg shadow-[0_24px_60px_rgba(11,30,67,0.15)] border border-slate-100 overflow-hidden flex flex-col my-8 animate-scaleUp">
                        
                        {/* Header */}
                        <div className="flex justify-between items-center p-6 border-b border-slate-100 bg-slate-50/50 sticky top-0 z-10">
                            <div>
                                <h3 className="text-base font-black text-[#0B1E43] tracking-tight">Request Freight Quote</h3>
                                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Please provide your details to proceed</p>
                            </div>
                            <button
                                onClick={() => setIsBroadcastModalOpen(false)}
                                className="text-slate-400 hover:text-slate-600 cursor-pointer bg-white rounded-full p-1.5 shadow-sm border border-slate-100"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {/* Body / Form */}
                        <form onSubmit={handleBroadcastSubmit} className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
                            
                            {/* Message / Additional Details */}
                            <div className="space-y-1">
                                <label className="block text-[10px] font-black text-slate-900 uppercase tracking-wider flex items-center gap-1">
                                    <FileText size={11} className="text-slate-400" /> Message / Additional Details
                                </label>
                                <textarea
                                    placeholder="Provide any specific requirements or details..."
                                    value={guestMessage}
                                    onChange={(e) => setGuestMessage(e.target.value)}
                                    className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#0066FF] transition-all min-h-[80px]"
                                ></textarea>
                            </div>

                            {/* Attach Document / Image */}
                            <div className="space-y-1">
                                <label className="block text-[10px] font-black text-slate-900 uppercase tracking-wider flex items-center gap-1">
                                    <FileText size={11} className="text-slate-400" /> Attach Document / Image (Optional)
                                </label>
                                <input
                                    type="file"
                                    onChange={(e) => setGuestAttachment(e.target.files[0])}
                                    className="w-full bg-slate-50 border border-dashed border-slate-300 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-600 focus:outline-none focus:border-[#0066FF] transition-all cursor-pointer file:mr-4 file:py-1 file:px-3 file:rounded-full file:border-0 file:text-[10px] file:font-black file:bg-[#0066FF] file:text-white hover:file:bg-[#0052cc]"
                                />
                            </div>

                            {/* Commodity Description & Target Price Row */}
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="block text-[10px] font-black text-slate-900 uppercase tracking-wider flex items-center gap-1">
                                        <Box size={11} className="text-slate-400" /> Commodity Description
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Machinery, Electronics"
                                        value={guestCommodity}
                                        onChange={(e) => setGuestCommodity(e.target.value)}
                                        className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#0066FF] transition-all"
                                        required
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="block text-[10px] font-black text-slate-900 uppercase tracking-wider flex items-center gap-1">
                                        <Info size={11} className="text-slate-400" /> My Target Price
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="Enter your target price"
                                        value={guestTargetPrice}
                                        onChange={(e) => setGuestTargetPrice(e.target.value)}
                                        className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#0066FF] transition-all"
                                    />
                                </div>
                            </div>

                            <div className="pt-4 border-t border-slate-100">
                                <h4 className="text-xs font-black text-slate-800 mb-4">Contact Information</h4>
                                
                                {/* Organization Name & GST Row */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                    <div className="space-y-1">
                                        <label className="block text-[10px] font-black text-slate-900 uppercase tracking-wider flex items-center gap-1">
                                            <Building size={11} className="text-slate-400" /> Organization / Client Name
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="Enter organization or client name"
                                            value={guestCompany}
                                            onChange={(e) => {
                                                setGuestCompany(e.target.value);
                                                setGuestName(e.target.value);
                                            }}
                                            className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#0066FF] transition-all"
                                            required
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="block text-[10px] font-black text-slate-900 uppercase tracking-wider flex items-center gap-1">
                                            <FileText size={11} className="text-slate-400" /> GST Number (Optional)
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="Enter GST Number"
                                            value={guestGst}
                                            onChange={(e) => setGuestGst(e.target.value)}
                                            className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#0066FF] transition-all"
                                        />
                                    </div>
                                </div>

                                {/* Mobile Code & Number */}
                                <div className="space-y-1 mb-4">
                                    <label className="block text-[10px] font-black text-slate-900 uppercase tracking-wider flex items-center gap-1">
                                        <Phone size={11} className="text-slate-400" /> Mobile Number
                                    </label>
                                    <div className="flex gap-2">
                                        <select
                                            value={guestPhoneCode}
                                            onChange={(e) => setGuestPhoneCode(e.target.value)}
                                            className="bg-white border border-slate-200 rounded-xl px-2 py-2.5 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#0066FF] cursor-pointer min-w-[100px]"
                                        >
                                            {COUNTRY_CODES.map((item) => (
                                                <option key={item.code} value={item.code}>
                                                    {item.country} ({item.code})
                                                </option>
                                            ))}
                                        </select>
                                        <input
                                            type="tel"
                                            placeholder="Mobile phone number"
                                            value={guestPhone}
                                            onChange={(e) => setGuestPhone(e.target.value)}
                                            className="flex-1 bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#0066FF] transition-all"
                                            required
                                        />
                                    </div>
                                </div>

                                {/* Email */}
                                <div className="space-y-1">
                                    <label className="block text-[10px] font-black text-slate-900 uppercase tracking-wider flex items-center gap-1">
                                        <Mail size={11} className="text-slate-400" /> Work Email
                                    </label>
                                    <input
                                        type="email"
                                        placeholder="client@company.com"
                                        value={guestEmail}
                                        onChange={(e) => setGuestEmail(e.target.value)}
                                        className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#0066FF] transition-all"
                                        required
                                    />
                                </div>
                            </div>

                            {/* Info text */}
                            <p className="text-[10px] text-slate-400 font-semibold leading-relaxed pt-2 text-center">
                                By submitting this request, you agree to let logistics scanner partners contact you with pricing quotes.
                            </p>

                            <button
                                type="submit"
                                disabled={enquiryStatus === 'submitting'}
                                className="w-full bg-[#0066FF] hover:bg-[#0052cc] disabled:bg-slate-300 text-white font-black text-sm py-4 rounded-xl transition-all shadow-md shadow-[#0066FF]/20 flex items-center justify-center gap-2 mt-4 cursor-pointer"
                            >
                                {enquiryStatus === 'submitting' ? <><Loader2 className="animate-spin" size={16} /> Submitting...</> : 'Submit Details & Raise Enquiry'}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Success Modal */}
            {showSuccessModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-fadeIn">
                    <div className="bg-white rounded-3xl w-full max-w-sm shadow-2xl p-8 text-center animate-scaleUp">
                        <div className="w-20 h-20 bg-green-50 rounded-full flex items-center justify-center mx-auto mb-6">
                            <CheckCircle size={40} className="text-green-500" />
                        </div>
                        <h3 className="text-2xl font-black text-slate-900 mb-2">Request Submitted!</h3>
                        <p className="text-sm text-slate-500 font-semibold mb-8">
                            Your freight quote request has been successfully broadcasted to our verified vendors. They will contact you shortly with their best pricing.
                        </p>
                        <button
                            onClick={() => setShowSuccessModal(false)}
                            className="w-full bg-[#0B1E43] hover:bg-[#152a55] text-white font-black text-sm py-4 rounded-xl transition-all shadow-lg shadow-[#0B1E43]/20 cursor-pointer"
                        >
                            Done
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default DelhiveryCalculator;
