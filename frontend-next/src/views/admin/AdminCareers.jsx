'use client';

import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Briefcase, Download, Search } from 'lucide-react';

export default function AdminCareers() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const fetchApps = async () => {
      try {
        const token = sessionStorage.getItem('adminToken');
        const res = await axios.get(`${process.env.NEXT_PUBLIC_API_BASE_URL}/careers`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.data?.success) setApplications(res.data.data || []);
      } catch (err) {
        console.error('Failed to fetch career applications:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchApps();
  }, []);

  const apiRoot = (process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');

  const filtered = applications.filter((a) =>
    [a.name, a.email, a.phone, a.qualification, a.position]
      .filter(Boolean)
      .some((v) => v.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-800 flex items-center gap-2">
            <Briefcase className="text-[#0066FF]" size={24} /> Career Applications
          </h1>
          <p className="text-sm text-slate-500">All resumes and job applications submitted from the Careers page.</p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, qualification..."
            className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#0066FF]"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-sm">
        {loading ? (
          <div className="p-8 text-center text-slate-500 text-sm">Loading applications...</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-sm">No career applications found.</div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 font-bold">
              <tr>
                <th className="px-4 py-3">Candidate</th>
                <th className="px-4 py-3">Qualification</th>
                <th className="px-4 py-3">Position / Exp</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Resume</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((app) => (
                <tr key={app._id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-800">{app.name}</div>
                    <div className="text-xs text-slate-500">{app.email}</div>
                    {app.phone && <div className="text-xs text-slate-500">{app.phone}</div>}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-700">{app.qualification}</td>
                  <td className="px-4 py-3">
                    <div className="text-slate-700">{app.position || 'General'}</div>
                    {app.experience && <div className="text-xs text-slate-500">{app.experience}</div>}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {new Date(app.createdAt).toLocaleDateString('en-IN')}
                  </td>
                  <td className="px-4 py-3">
                    <a
                      href={app.resumeUrl?.startsWith('http') ? app.resumeUrl : `${apiRoot}${app.resumeUrl}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-[#0066FF] rounded-lg text-xs font-bold hover:bg-blue-100"
                    >
                      <Download size={14} /> View Resume
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
