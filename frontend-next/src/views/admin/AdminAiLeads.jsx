'use client';
import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Bot, Loader2, Mail, Phone, Search } from 'lucide-react';

const AdminAiLeads = () => {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const fetchLeads = async () => {
      try {
        setLoading(true);
        const res = await axios.get(`${process.env.NEXT_PUBLIC_API_BASE_URL}/chatbot/leads`, {
          headers: { Authorization: `Bearer ${sessionStorage.getItem('adminToken')}` }
        });
        setLeads(res.data?.leads || []);
      } catch (err) {
        console.error('Error fetching AI leads:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchLeads();
  }, []);

  const filtered = leads.filter(l => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (l.name || '').toLowerCase().includes(q) ||
      (l.email || '').toLowerCase().includes(q) ||
      (l.phone || '').toLowerCase().includes(q) ||
      (l.businessType || '').toLowerCase().includes(q) ||
      (l.query || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-[0_12px_40px_rgba(11,30,67,0.03)] space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl font-black text-[#0B1E43] flex items-center gap-2">
            <Bot className="w-5 h-5 text-[#0066FF]" />
            AI Leads
          </h2>
          <p className="text-xs text-slate-500 font-bold uppercase tracking-wider mt-1">
            Public / Guest users who interacted with Logistics AI Bot
          </p>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search name, email, phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:border-[#0066FF]"
            />
          </div>
          <span className="text-xs font-bold text-[#0066FF] bg-blue-50 px-3.5 py-1.5 rounded-full border border-blue-100 shrink-0">
            Total: {filtered.length}
          </span>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-[#0066FF]" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 bg-slate-50 rounded-2xl border border-slate-100 border-dashed">
          <Bot className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-sm font-black text-slate-700">No AI Leads Found</h3>
          <p className="text-xs font-semibold text-slate-400 mt-1">Public AI Bot leads will appear here.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse whitespace-nowrap">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="py-3 px-4 text-xs font-black text-slate-400 uppercase tracking-wider">Date</th>
                <th className="py-3 px-4 text-xs font-black text-slate-400 uppercase tracking-wider">Name</th>
                <th className="py-3 px-4 text-xs font-black text-slate-400 uppercase tracking-wider">Mobile</th>
                <th className="py-3 px-4 text-xs font-black text-slate-400 uppercase tracking-wider">Email</th>
                <th className="py-3 px-4 text-xs font-black text-slate-400 uppercase tracking-wider">Type</th>
                <th className="py-3 px-4 text-xs font-black text-slate-400 uppercase tracking-wider">First Query</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs font-semibold">
              {filtered.map((lead) => (
                <tr key={lead._id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3.5 px-4 text-slate-500">
                    {lead.createdAt ? new Date(lead.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : 'N/A'}
                  </td>
                  <td className="py-3.5 px-4 font-bold text-slate-900">{lead.name}</td>
                  <td className="py-3.5 px-4 text-slate-700">
                    <span className="inline-flex items-center gap-1.5">
                      <Phone size={12} className="text-[#0066FF]" />
                      {lead.phone}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-slate-700">
                    <span className="inline-flex items-center gap-1.5">
                      <Mail size={12} className="text-[#0066FF]" />
                      {lead.email}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-50 text-blue-700 border border-blue-200">
                      {lead.businessType || 'Exporter'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-slate-600 max-w-xs truncate" title={lead.query}>
                    {lead.query || '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default AdminAiLeads;
