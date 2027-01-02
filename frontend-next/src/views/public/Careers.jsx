'use client';

import React, { useState } from 'react';
import axios from 'axios';
import {
  Briefcase,
  Mail,
  Upload,
  CheckCircle2,
  FileText,
  User,
  Phone,
  GraduationCap,
  Clock,
  MessageSquare,
  Rocket,
  Handshake,
  Star,
  Send,
  ChevronRight,
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function Careers() {
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    qualification: '',
    position: '',
    experience: '',
    message: '',
  });
  const [resume, setResume] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.qualification.trim()) {
      toast.error('Please fill Name, Email, and Qualification.');
      return;
    }
    if (!resume) {
      toast.error('Please upload your resume (PDF/DOC/DOCX).');
      return;
    }

    try {
      setSubmitting(true);
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      fd.append('resume', resume);

      const res = await axios.post(`${process.env.NEXT_PUBLIC_API_BASE_URL}/careers`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (res.data?.success) {
        setSubmitted(true);
        toast.success('Application submitted successfully!');
        setForm({ name: '', email: '', phone: '', qualification: '', position: '', experience: '', message: '' });
        setResume(null);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit application.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#eef5ff] via-[#f6f9ff] to-white pt-10 pb-16 px-4 sm:px-6 lg:px-8 text-slate-800">
      <div className="max-w-5xl mx-auto space-y-10">
        {/* Hero Section */}
        <div className="space-y-5">
          <div className="space-y-3 max-w-2xl">
            <h1 className="text-4xl sm:text-5xl font-black text-slate-900 leading-tight tracking-tight">
              Build the Future of{' '}
              <span className="text-[#0066FF]">Global Logistics</span>
            </h1>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
              Join our growing team. Fill out the application form below and upload your resume, or email your profile directly to our HR team.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-blue-100 shadow-sm text-xs font-bold text-slate-700">
              <span className="w-6 h-6 rounded-full bg-blue-50 text-[#0066FF] flex items-center justify-center">
                <Rocket size={13} />
              </span>
              Grow Your Career
            </span>
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-blue-100 shadow-sm text-xs font-bold text-slate-700">
              <span className="w-6 h-6 rounded-full bg-blue-50 text-[#0066FF] flex items-center justify-center">
                <Handshake size={13} />
              </span>
              Be a Part of Our Team
            </span>
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-blue-100 shadow-sm text-xs font-bold text-slate-700">
              <span className="w-6 h-6 rounded-full bg-blue-50 text-[#0066FF] flex items-center justify-center">
                <Star size={13} />
              </span>
              Build Something Great
            </span>
          </div>
        </div>

        {/* Main Elevated Card */}
        <div className="bg-white rounded-3xl shadow-xl shadow-blue-900/5 border border-slate-100 p-5 sm:p-8 space-y-7">
          {/* Direct Email Banner */}
          <div className="bg-gradient-to-r from-[#0052d4] via-[#0066FF] to-[#1a75ff] rounded-2xl p-5 sm:p-6 text-white flex flex-col sm:flex-row items-center justify-between gap-4 shadow-md">
            <div className="flex items-center gap-4 text-center sm:text-left">
              <div className="hidden sm:flex w-11 h-11 rounded-xl bg-white/15 backdrop-blur items-center justify-center shrink-0">
                <Mail size={20} className="text-white" />
              </div>
              <div className="space-y-0.5">
                <h2 className="text-base sm:text-lg font-bold">Prefer not to fill the form?</h2>
                <p className="text-blue-100 text-xs sm:text-sm">
                  You can also send your details and resume directly to{' '}
                  <span className="font-bold underline text-white">hr@logisticsscanner.com</span>
                </p>
              </div>
            </div>
            <a
              href="mailto:hr@logisticsscanner.com?subject=Job%20Application%20-%20Logistics%20Scanner"
              className="shrink-0 inline-flex items-center gap-2 px-5 py-2.5 bg-white text-[#0066FF] font-bold text-xs sm:text-sm rounded-xl hover:bg-blue-50 transition-colors shadow-sm"
            >
              <Mail size={15} />
              Email hr@logisticsscanner.com
              <ChevronRight size={15} />
            </a>
          </div>

          {submitted ? (
            <div className="text-center py-12 space-y-4">
              <CheckCircle2 size={54} className="mx-auto text-emerald-500" />
              <h3 className="text-2xl font-bold text-slate-900">Application Received!</h3>
              <p className="text-slate-600 text-sm max-w-md mx-auto">
                Thank you for applying at Logistics Scanner. Our HR team will review your resume and get back to you soon.
              </p>
              <button
                onClick={() => setSubmitted(false)}
                className="px-6 py-2.5 bg-[#0066FF] text-white text-sm font-bold rounded-xl hover:bg-blue-700 transition-colors"
              >
                Submit Another Application
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg bg-blue-50 text-[#0066FF] flex items-center justify-center">
                      <User size={14} />
                    </span>
                    <input
                      required
                      type="text"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="Enter your full name"
                      className="w-full pl-12 pr-4 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:border-[#0066FF]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Email Address <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg bg-blue-50 text-[#0066FF] flex items-center justify-center">
                      <Mail size={14} />
                    </span>
                    <input
                      required
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="you@example.com"
                      className="w-full pl-12 pr-4 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:border-[#0066FF]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Mobile Number</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg bg-blue-50 text-[#0066FF] flex items-center justify-center">
                      <Phone size={14} />
                    </span>
                    <input
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="+91 9876543210"
                      className="w-full pl-12 pr-4 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:border-[#0066FF]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Highest Qualification <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg bg-blue-50 text-[#0066FF] flex items-center justify-center">
                      <GraduationCap size={14} />
                    </span>
                    <input
                      required
                      type="text"
                      value={form.qualification}
                      onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                      placeholder="e.g. MBA Logistics, B.Tech, B.Com"
                      className="w-full pl-12 pr-4 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:border-[#0066FF]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Position / Department</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg bg-blue-50 text-[#0066FF] flex items-center justify-center">
                      <Briefcase size={14} />
                    </span>
                    <input
                      type="text"
                      value={form.position}
                      onChange={(e) => setForm({ ...form, position: e.target.value })}
                      placeholder="e.g. Operations, Sales, Tech"
                      className="w-full pl-12 pr-4 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:border-[#0066FF]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Experience (Years)</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg bg-blue-50 text-[#0066FF] flex items-center justify-center">
                      <Clock size={14} />
                    </span>
                    <input
                      type="text"
                      value={form.experience}
                      onChange={(e) => setForm({ ...form, experience: e.target.value })}
                      placeholder="e.g. Fresher, 2 Years"
                      className="w-full pl-12 pr-4 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:border-[#0066FF]"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Cover Note / Message</label>
                <div className="relative">
                  <span className="absolute left-3 top-3 w-7 h-7 rounded-lg bg-blue-50 text-[#0066FF] flex items-center justify-center">
                    <MessageSquare size={14} />
                  </span>
                  <textarea
                    rows={3}
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    placeholder="Tell us briefly about yourself..."
                    className="w-full pl-12 pr-4 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:border-[#0066FF]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Upload Resume (PDF / DOC / DOCX, max 5MB) <span className="text-rose-500">*</span>
                </label>
                <label className="flex flex-col items-center justify-center gap-1 px-4 py-6 border-2 border-dashed border-slate-300 rounded-2xl cursor-pointer hover:border-[#0066FF] hover:bg-blue-50/40 transition-colors bg-slate-50/40">
                  {resume ? (
                    <span className="flex items-center gap-2 text-sm font-semibold text-[#0066FF]">
                      <FileText size={18} /> {resume.name}
                    </span>
                  ) : (
                    <>
                      <span className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                        <Upload size={18} className="text-[#0066FF]" /> Click to choose resume file
                      </span>
                      <span className="text-xs text-slate-400">or drag and drop</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx"
                    className="hidden"
                    onChange={(e) => setResume(e.target.files?.[0] || null)}
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 bg-gradient-to-r from-[#0052d4] to-[#0066FF] text-white font-bold text-sm rounded-xl hover:opacity-95 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2 shadow-md shadow-blue-600/20"
              >
                <Send size={15} />
                {submitting ? 'Submitting Application...' : 'Submit Application →'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
