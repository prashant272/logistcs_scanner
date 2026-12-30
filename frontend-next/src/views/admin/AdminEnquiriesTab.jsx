'use client';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { Search, Loader2, Trash2, Edit, AlertCircle, CheckCircle, FileText, ChevronLeft, ChevronRight, Save, X, Globe, UserCheck, Send, Clock, Calendar, Building2 } from 'lucide-react';

const AdminEnquiriesTab = () => {
    const [enquiries, setEnquiries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');

    const [editingEnq, setEditingEnq] = useState(null);
    const [editFormData, setEditFormData] = useState({ status: '', price: '' });

    // Broadcast scheduling state
    const [scheduleModal, setScheduleModal] = useState({ isOpen: false, enqId: null, date: '' });

    // Auto broadcast settings state
    const [holdEnquiries, setHoldEnquiries] = useState(true);

    const fetchHoldSetting = async () => {
        try {
            const token = sessionStorage.getItem('adminToken');
            const res = await axios.get(`${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/settings/hold-enquiries`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setHoldEnquiries(res.data.holdEnquiriesForManualBroadcast);
        } catch (error) {
            console.error('Failed to fetch hold setting');
        }
    };

    const toggleHoldSetting = async () => {
        try {
            const token = sessionStorage.getItem('adminToken');
            const newValue = !holdEnquiries;
            await axios.put(`${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/settings/hold-enquiries`, { value: newValue }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setHoldEnquiries(newValue);
        } catch (error) {
            alert('Failed to update setting');
        }
    };

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchQuery);
            setPage(1); // Reset page on new search
        }, 500);
        return () => clearTimeout(timer);
    }, [searchQuery]);

    const observer = useRef();
    const lastEnquiryElementRef = useCallback(node => {
        if (loading) return;
        if (observer.current) observer.current.disconnect();
        observer.current = new IntersectionObserver(entries => {
            if (entries[0].isIntersecting && hasMore) {
                setPage(prevPage => prevPage + 1);
            }
        });
        if (node) observer.current.observe(node);
    }, [loading, hasMore]);

    const fetchEnquiries = async () => {
        try {
            setLoading(true);
            const token = sessionStorage.getItem('adminToken');
            const res = await axios.get(`${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/enquiries?page=${page}&limit=10&search=${debouncedSearch}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (page === 1) {
                setEnquiries(res.data.enquiries);
            } else {
                setEnquiries(prev => [...prev, ...res.data.enquiries]);
            }
            setHasMore(res.data.page < res.data.pages);
            setLoading(false);
        } catch (error) {
            console.error('Failed to fetch enquiries', error);
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchEnquiries();
        fetchHoldSetting();
    }, [page, debouncedSearch]);

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this enquiry? This action cannot be undone.')) return;

        try {
            const token = sessionStorage.getItem('adminToken');
            await axios.delete(`${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/enquiries/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            fetchEnquiries();
        } catch (error) {
            alert('Failed to delete enquiry');
        }
    };

    const handleEditClick = (enq) => {
        setEditingEnq(enq._id);
        const nameVal = (enq.guestName === 'Guest' && enq.guestCompany)
            ? enq.guestCompany
            : (enq.guestName || enq.client?.name || '');

        setEditFormData({
            guestName: nameVal,
            guestCompany: enq.guestCompany || enq.client?.company || '',
            guestEmail: enq.guestEmail || enq.client?.email || '',
            guestPhone: enq.guestPhone || enq.client?.phone || '',
            status: enq.status || 'Pending',
            price: enq.price !== undefined && enq.price !== null ? enq.price : '',
            fromLocation: enq.fromLocation || '',
            toLocation: enq.toLocation || '',
            type: enq.type || '',
            commodity: enq.commodity || '',
            weightRange: enq.weightRange || '',
            shipmentDate: enq.shipmentDate || ''
        });
    };

    const handleSaveEdit = async (id) => {
        try {
            const token = sessionStorage.getItem('adminToken');
            await axios.put(`${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/enquiries/${id}`, editFormData, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setEditingEnq(null);
            fetchEnquiries();
        } catch (error) {
            alert('Failed to update enquiry');
        }
    };

    const handleBroadcastNow = async (id) => {
        if (!window.confirm('Are you sure you want to broadcast this enquiry to vendors right now?')) return;
        try {
            const token = sessionStorage.getItem('adminToken');
            await axios.post(`${process.env.NEXT_PUBLIC_API_BASE_URL}/enquiries/${id}/broadcast`, {}, {
                headers: { Authorization: `Bearer ${token}` }
            });
            alert('Enquiry broadcasted successfully!');
            fetchEnquiries();
        } catch (error) {
            alert('Failed to broadcast enquiry');
        }
    };

    const handleScheduleSubmit = async () => {
        if (!scheduleModal.date) {
            alert('Please select a date and time');
            return;
        }
        try {
            const token = sessionStorage.getItem('adminToken');
            const isoStringTime = new Date(scheduleModal.date).toISOString();
            await axios.post(`${process.env.NEXT_PUBLIC_API_BASE_URL}/enquiries/${scheduleModal.enqId}/schedule`, {
                scheduledTime: isoStringTime
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            alert('Enquiry scheduled successfully!');
            setScheduleModal({ isOpen: false, enqId: null, date: '' });
            fetchEnquiries();
        } catch (error) {
            alert('Failed to schedule enquiry');
        }
    };

    const getStatusBadge = (status) => {
        switch (status) {
            case 'Accepted': return <span className="bg-emerald-100 text-emerald-700 px-2 py-1 rounded-md text-[10px] font-bold">Accepted</span>;
            case 'Declined': return <span className="bg-red-100 text-red-700 px-2 py-1 rounded-md text-[10px] font-bold">Declined</span>;
            case 'Completed': return <span className="bg-blue-100 text-blue-700 px-2 py-1 rounded-md text-[10px] font-bold">Completed</span>;
            default: return <span className="bg-amber-100 text-amber-700 px-2 py-1 rounded-md text-[10px] font-bold">Pending</span>;
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-black text-slate-900 tracking-tight">Manage Enquiries</h1>
                <p className="text-slate-500 font-bold mt-1">View, edit, and delete all enquiries across the platform.</p>
            </div>

            <div className="bg-white border-2 border-slate-100 shadow-[0_8px_30px_rgba(11,30,67,0.04)] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="relative w-full max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input
                        type="text"
                        placeholder="Search by name, email, or location..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#0066FF] outline-none text-sm font-bold text-slate-700 transition-all bg-slate-50"
                    />
                </div>

                <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-xl">
                    <span className="text-xs font-black uppercase tracking-wider text-slate-600">
                        Stop Enquiries (Manual)
                    </span>
                    <button
                        onClick={toggleHoldSetting}
                        className={`w-12 h-6 rounded-full transition-colors relative ${holdEnquiries ? 'bg-[#0066FF]' : 'bg-slate-300'}`}
                    >
                        <span className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${holdEnquiries ? 'left-7' : 'left-1'}`}></span>
                    </button>
                    <span className={`text-[10px] font-black uppercase ${holdEnquiries ? 'text-[#0066FF]' : 'text-slate-400'}`}>
                        {holdEnquiries ? 'ON' : 'OFF'}
                    </span>
                </div>
            </div>

            <div className="bg-white rounded-3xl border border-slate-100 shadow-xl shadow-slate-200/40 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[800px]">
                        <thead>
                            <tr className="bg-slate-50/80 border-b border-slate-200">
                                <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-widest">Enquiry Info</th>
                                <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-widest">Route & Cargo</th>
                                <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-widest">Status / Price</th>
                                <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-widest text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {enquiries.length === 0 && !loading ? (
                                <tr>
                                    <td colSpan="4" className="p-8 text-center text-slate-400 font-bold text-sm">No enquiries found.</td>
                                </tr>
                            ) : (
                                enquiries.map((enq, index) => {
                                    const isLast = index === enquiries.length - 1;
                                    return (
                                        <tr
                                            key={enq._id}
                                            ref={isLast ? lastEnquiryElementRef : null}
                                            className="hover:bg-blue-50/30 transition-colors"
                                        >
                                            <td className="p-4 align-top">
                                                <div className="flex items-start gap-3">
                                                    <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
                                                        <FileText size={14} className="text-slate-500" />
                                                    </div>
                                                    <div className="flex-1">
                                                        <div className="mb-2 flex items-center gap-2">
                                                            {enq.isDirect ? (
                                                                (enq.client && enq.client.role === 'vendor') ? (
                                                                    <div className="inline-flex items-center gap-1.5 bg-indigo-50/80 border border-indigo-200 text-indigo-700 px-2.5 py-1 rounded-lg">
                                                                        <Building2 size={12} />
                                                                        <span className="text-[10px] font-black uppercase tracking-widest">B2B Enquiry</span>
                                                                    </div>
                                                                ) : (
                                                                    <div className="inline-flex items-center gap-1.5 bg-blue-50/80 border border-blue-200 text-blue-700 px-2.5 py-1 rounded-lg">
                                                                        <Globe size={12} />
                                                                        <span className="text-[10px] font-black uppercase tracking-widest">Direct Enquiry</span>
                                                                    </div>
                                                                )
                                                            ) : (
                                                                <div className="inline-flex items-center gap-1.5 bg-purple-50/80 border border-purple-200 text-purple-700 px-2.5 py-1 rounded-lg">
                                                                    <UserCheck size={12} />
                                                                    <span className="text-[10px] font-black uppercase tracking-widest truncate max-w-[200px]" title={enq.vendor?.name}>Targeted: {enq.vendor?.name || 'Unknown Vendor'}</span>
                                                                </div>
                                                            )}
                                                            {enq.source && (
                                                                <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${enq.source === 'app' ? 'bg-fuchsia-50/80 border-fuchsia-200 text-fuchsia-700' : 'bg-cyan-50/80 border-cyan-200 text-cyan-700'}`}>
                                                                    <span className="text-[10px] font-black uppercase tracking-widest">{enq.source === 'app' ? '📱 App' : '🌐 Web'}</span>
                                                                </div>
                                                            )}
                                                        </div>

                                                        {editingEnq === enq._id ? (
                                                            <div className="flex flex-col gap-2 w-64 mt-2">
                                                                <div>
                                                                    <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Name</label>
                                                                    <input
                                                                        type="text"
                                                                        value={editFormData.guestName}
                                                                        onChange={(e) => setEditFormData({ ...editFormData, guestName: e.target.value })}
                                                                        className="w-full text-xs font-bold border-2 border-slate-200 focus:border-blue-500 rounded-lg px-2.5 py-1.5 outline-none transition-colors"
                                                                        placeholder="Name / Contact Person"
                                                                    />
                                                                </div>
                                                                <div>
                                                                    <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Company</label>
                                                                    <input
                                                                        type="text"
                                                                        value={editFormData.guestCompany}
                                                                        onChange={(e) => setEditFormData({ ...editFormData, guestCompany: e.target.value })}
                                                                        className="w-full text-xs font-bold border-2 border-slate-200 focus:border-blue-500 rounded-lg px-2.5 py-1.5 outline-none transition-colors"
                                                                        placeholder="Company Name"
                                                                    />
                                                                </div>
                                                                <div>
                                                                    <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Email</label>
                                                                    <input
                                                                        type="email"
                                                                        value={editFormData.guestEmail}
                                                                        onChange={(e) => setEditFormData({ ...editFormData, guestEmail: e.target.value })}
                                                                        className="w-full text-xs font-bold border-2 border-slate-200 focus:border-blue-500 rounded-lg px-2.5 py-1.5 outline-none transition-colors"
                                                                        placeholder="Email Address"
                                                                    />
                                                                </div>
                                                                <div>
                                                                    <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Contact / Phone</label>
                                                                    <input
                                                                        type="text"
                                                                        value={editFormData.guestPhone}
                                                                        onChange={(e) => setEditFormData({ ...editFormData, guestPhone: e.target.value })}
                                                                        className="w-full text-xs font-bold border-2 border-slate-200 focus:border-blue-500 rounded-lg px-2.5 py-1.5 outline-none transition-colors"
                                                                        placeholder="Phone Number"
                                                                    />
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <>
                                                                <p className="text-sm font-black text-slate-800">
                                                                    {(enq.guestName === 'Guest' && enq.guestCompany)
                                                                        ? enq.guestCompany
                                                                        : (enq.guestName || enq.client?.name || 'Unknown')}
                                                                </p>
                                                                {enq.guestCompany && enq.guestCompany !== enq.guestName && enq.guestName !== 'Guest' && (
                                                                    <p className="text-[11px] font-bold text-slate-600">{enq.guestCompany}</p>
                                                                )}
                                                                <p className="text-[10px] font-bold text-slate-500">{enq.guestEmail || enq.client?.email}</p>
                                                                {(enq.guestPhone || enq.client?.phone) && (
                                                                    <p className="text-[10px] font-bold text-slate-500">📞 {enq.guestPhone || enq.client?.phone}</p>
                                                                )}
                                                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mt-1">{new Date(enq.createdAt).toLocaleDateString()}</p>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            {/* Cargo Info */}
                                            <td className="p-4 align-top">
                                                {editingEnq === enq._id ? (
                                                    <div className="flex flex-col gap-2 w-72">
                                                        <div>
                                                            <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Route (Origin → Destination)</label>
                                                            <div className="flex gap-2 items-center">
                                                                <input
                                                                    type="text"
                                                                    value={editFormData.fromLocation}
                                                                    onChange={(e) => setEditFormData({ ...editFormData, fromLocation: e.target.value })}
                                                                    className="w-full text-xs font-bold border-2 border-slate-200 focus:border-blue-500 rounded-lg px-2 py-1.5 outline-none transition-colors"
                                                                    placeholder="From Port/City"
                                                                />
                                                                <span className="text-slate-300 self-center">→</span>
                                                                <input
                                                                    type="text"
                                                                    value={editFormData.toLocation}
                                                                    onChange={(e) => setEditFormData({ ...editFormData, toLocation: e.target.value })}
                                                                    className="w-full text-xs font-bold border-2 border-slate-200 focus:border-blue-500 rounded-lg px-2 py-1.5 outline-none transition-colors"
                                                                    placeholder="To Port/City"
                                                                />
                                                            </div>
                                                        </div>
                                                        <div>
                                                            <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Mode & Commodity</label>
                                                            <div className="flex gap-2">
                                                                <select
                                                                    value={editFormData.type?.toLowerCase()}
                                                                    onChange={(e) => setEditFormData({ ...editFormData, type: e.target.value })}
                                                                    className="w-1/2 text-[11px] font-black border-2 border-slate-200 focus:border-blue-500 rounded-lg px-2 py-1.5 outline-none transition-colors uppercase bg-white"
                                                                >
                                                                    <option value="sea">SEA</option>
                                                                    <option value="air">AIR</option>
                                                                    <option value="land">LAND</option>
                                                                    <option value="warehouse">WAREHOUSE</option>
                                                                    <option value="cha">CHA</option>
                                                                </select>
                                                                <input
                                                                    type="text"
                                                                    value={editFormData.commodity}
                                                                    onChange={(e) => setEditFormData({ ...editFormData, commodity: e.target.value })}
                                                                    className="w-1/2 text-[11px] font-bold border-2 border-slate-200 focus:border-blue-500 rounded-lg px-2 py-1.5 outline-none transition-colors"
                                                                    placeholder="Commodity"
                                                                />
                                                            </div>
                                                        </div>
                                                        <div>
                                                            <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Weight & Shipment Date</label>
                                                            <div className="flex gap-2">
                                                                <input
                                                                    type="text"
                                                                    value={editFormData.weightRange}
                                                                    onChange={(e) => setEditFormData({ ...editFormData, weightRange: e.target.value })}
                                                                    className="w-1/2 text-[11px] font-bold border-2 border-slate-200 focus:border-blue-500 rounded-lg px-2 py-1.5 outline-none transition-colors"
                                                                    placeholder="Weight (e.g. 500 kg)"
                                                                />
                                                                <input
                                                                    type="text"
                                                                    value={editFormData.shipmentDate}
                                                                    onChange={(e) => setEditFormData({ ...editFormData, shipmentDate: e.target.value })}
                                                                    className="w-1/2 text-[11px] font-bold border-2 border-slate-200 focus:border-blue-500 rounded-lg px-2 py-1.5 outline-none transition-colors"
                                                                    placeholder="Shipment Date"
                                                                />
                                                            </div>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <>
                                                        <div className="font-bold text-slate-800 text-sm flex items-center gap-2 group-hover:text-blue-600 transition-colors">
                                                            {enq.fromLocation} <span className="text-slate-300">→</span> {enq.toLocation}
                                                        </div>
                                                        <div className="text-xs font-black mt-1.5 flex items-center gap-2 flex-wrap">
                                                            <span className="bg-blue-600 text-white px-2 py-0.5 rounded shadow-sm">Cargo: {enq.type?.toUpperCase()}</span>
                                                            <span className="bg-slate-700 text-white px-2 py-0.5 rounded shadow-sm">Comm: {enq.commodity || 'N/A'}</span>
                                                            {enq.weightRange && (
                                                                <span className="bg-amber-500 text-white px-2 py-0.5 rounded shadow-sm">Weight: {enq.weightRange}</span>
                                                            )}
                                                            {enq.shipmentDate && (
                                                                <span className="bg-emerald-600 text-white px-2 py-0.5 rounded shadow-sm">Shipment: {new Date(enq.shipmentDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                                                            )}
                                                        </div>
                                                    </>
                                                )}
                                            </td>
                                            <td className="p-4 align-top">
                                                {editingEnq === enq._id ? (
                                                    <div className="space-y-2 w-36">
                                                        <div>
                                                            <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Status</label>
                                                            <select
                                                                value={editFormData.status}
                                                                onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value })}
                                                                className="w-full text-xs font-bold p-1.5 border-2 border-slate-200 rounded-lg outline-none focus:border-blue-500 bg-white"
                                                            >
                                                                <option value="Pending">Pending</option>
                                                                <option value="Accepted">Accepted</option>
                                                                <option value="Declined">Declined</option>
                                                                <option value="Completed">Completed</option>
                                                            </select>
                                                        </div>
                                                        <div>
                                                            <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Price</label>
                                                            <input
                                                                type="number"
                                                                placeholder="Price ($)"
                                                                value={editFormData.price}
                                                                onChange={(e) => setEditFormData({ ...editFormData, price: e.target.value })}
                                                                className="w-full text-xs font-bold p-1.5 border-2 border-slate-200 rounded-lg outline-none focus:border-blue-500"
                                                            />
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div>
                                                        {getStatusBadge(enq.status)}
                                                        {enq.price && <p className="text-xs font-black text-slate-700 mt-1.5">$ {enq.price}</p>}
                                                        {enq.responses && enq.responses.filter(r => r.status === 'Accepted').length > 0 && (
                                                            <div className="mt-2 text-[10px] bg-slate-50 p-1.5 rounded-lg border border-slate-100">
                                                                <p className="font-bold text-slate-500 mb-1">Accepted by:</p>
                                                                {enq.responses.filter(r => r.status === 'Accepted').map((r, idx) => (
                                                                    <p key={idx} className="font-black text-emerald-600 truncate max-w-[150px]" title={r.vendor?.name || 'Unknown Vendor'}>
                                                                        {r.vendor?.name || 'Unknown Vendor'}
                                                                    </p>
                                                                ))}
                                                            </div>

                                                        )}

                                                        {/* Broadcast Status */}
                                                        <div className="mt-3">
                                                            {enq.isBroadcasted ? (
                                                                <div className="flex flex-wrap items-center gap-1.5">
                                                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-md border border-emerald-100">
                                                                        <CheckCircle size={10} /> Broadcasted
                                                                    </span>
                                                                    {(enq.isRebroadcast || enq.rebroadcastAt || enq.isRebroadcasted) && (
                                                                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-1 rounded-md border border-purple-200">
                                                                            Re-Broadcasted
                                                                            {enq.originalCreatedAt && (
                                                                                <span className="text-purple-500 font-semibold">
                                                                                    (Orig: {new Date(enq.originalCreatedAt).toLocaleDateString('en-IN')})
                                                                                </span>
                                                                            )}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            ) : enq.scheduledBroadcastTime ? (
                                                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded-md border border-blue-100">
                                                                    <Clock size={10} /> Scheduled: {new Date(enq.scheduledBroadcastTime).toLocaleString()}
                                                                </span>
                                                            ) : (
                                                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-1 rounded-md border border-amber-100">
                                                                    <AlertCircle size={10} /> Pending Broadcast
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                )}
                                            </td>
                                            <td className="p-4 align-top text-right space-x-2">
                                                {editingEnq === enq._id ? (
                                                    <>
                                                        <button onClick={() => handleSaveEdit(enq._id)} className="inline-flex p-1.5 bg-emerald-100 hover:bg-emerald-200 text-emerald-600 rounded-lg transition-colors" title="Save"><Save size={14} /></button>
                                                        <button onClick={() => setEditingEnq(null)} className="inline-flex p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg transition-colors" title="Cancel"><X size={14} /></button>
                                                    </>
                                                ) : (
                                                    <>
                                                        <button onClick={() => handleEditClick(enq)} className="inline-flex p-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg transition-colors" title="Edit"><Edit size={14} /></button>
                                                        <button onClick={() => handleDelete(enq._id)} className="inline-flex p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg transition-colors" title="Delete"><Trash2 size={14} /></button>

                                                        {!enq.isBroadcasted && !enq.scheduledBroadcastTime && (
                                                            <>
                                                                <button onClick={() => handleBroadcastNow(enq._id)} className="inline-flex p-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-600 rounded-lg transition-colors ml-2" title="Send to Vendors Now"><Send size={14} /></button>
                                                                <button onClick={() => setScheduleModal({ isOpen: true, enqId: enq._id, date: enq.scheduledBroadcastTime ? new Date(new Date(enq.scheduledBroadcastTime).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '' })} className="inline-flex p-1.5 bg-amber-50 hover:bg-amber-100 text-amber-600 rounded-lg transition-colors" title="Schedule Broadcast"><Clock size={14} /></button>
                                                            </>
                                                        )}
                                                    </>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                            {loading && (
                                <tr>
                                    <td colSpan="4" className="p-8 text-center">
                                        <div className="flex justify-center"><Loader2 className="animate-spin text-blue-500" size={24} /></div>
                                        <p className="text-slate-500 text-xs font-bold mt-2">Loading more enquiries...</p>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Schedule Modal */}
            {scheduleModal.isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
                        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                            <h3 className="text-lg font-black text-slate-800 flex items-center gap-2">
                                <Calendar className="text-blue-500" size={20} />
                                Schedule Broadcast
                            </h3>
                            <button onClick={() => setScheduleModal({ isOpen: false, enqId: null, date: '' })} className="text-slate-400 hover:text-slate-600 transition-colors p-1 rounded-md hover:bg-slate-100">
                                <X size={20} />
                            </button>
                        </div>
                        <div className="p-5">
                            <label className="block text-xs font-black text-slate-500 uppercase tracking-wider mb-2">Select Date & Time</label>
                            <input
                                type="datetime-local"
                                value={scheduleModal.date}
                                onClick={(e) => {
                                    try { e.target.showPicker(); } catch (err) { }
                                }}
                                onChange={(e) => setScheduleModal({ ...scheduleModal, date: e.target.value })}
                                className="w-full p-3 border-2 border-slate-100 rounded-xl outline-none focus:border-blue-500 transition-colors text-sm font-bold text-slate-700 cursor-pointer"
                            />
                            <p className="text-[10px] font-bold text-slate-400 mt-3 flex items-center gap-1.5 bg-blue-50 text-blue-600 p-2 rounded-lg">
                                <AlertCircle size={12} className="shrink-0" />
                                The enquiry will be automatically broadcasted to vendors at this exact time.
                            </p>
                        </div>
                        <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex justify-end gap-3">
                            <button
                                onClick={() => setScheduleModal({ isOpen: false, enqId: null, date: '' })}
                                className="px-4 py-2 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-200 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleScheduleSubmit}
                                className="px-6 py-2 rounded-xl text-sm font-black text-white bg-[#0066FF] hover:bg-blue-700 shadow-lg shadow-blue-500/30 transition-all active:scale-95 flex items-center gap-2"
                            >
                                <Clock size={16} /> Confirm Schedule
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminEnquiriesTab;
