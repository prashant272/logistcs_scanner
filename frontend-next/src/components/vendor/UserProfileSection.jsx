'use client';
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { User, Calendar } from 'lucide-react';
import { isPlanActive, isAnyActivePaidPlan, formatPlanDate } from '../../utils/planHelpers';

const UserProfileSection = ({ user }) => {
  const router = useRouter();
  const [currentDateTime, setCurrentDateTime] = useState('');

  useEffect(() => {
    const updateDateTime = () => {
      const now = new Date();
      const options = { 
        day: '2-digit', 
        month: 'short', 
        year: 'numeric', 
        hour: '2-digit', 
        minute: '2-digit', 
        hour12: true 
      };
      setCurrentDateTime(now.toLocaleDateString('en-GB', options).replace(',', ''));
    };
    updateDateTime();
    // Interval intentionally removed to prevent live time updates as per user request
  }, []);

  return (
    <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-[0_12px_40px_rgba(11,30,67,0.03)] space-y-5">
      <div className="flex items-center gap-2 text-xs font-black text-[#0066FF] uppercase tracking-widest">
        <User size={16} /> User Profile
      </div>
      <div className="space-y-3">
        <h4 className="text-xs font-bold text-slate-800 leading-relaxed">
          Welcome, <span className="text-[#0066FF] font-black">{user?.name || 'Sandeep'}</span>
          <span className="text-slate-400 block text-[10px] mt-0.5 font-bold uppercase tracking-wider">{user?.company || 'PIRAMAL LOGISTICS'}</span>
        </h4>
        
        <div className="flex items-center gap-2 text-[10px] text-slate-500 font-extrabold bg-[#f4f7fc] p-2.5 rounded-xl border border-slate-100/50 uppercase tracking-wider">
          <Calendar size={13} className="text-[#0066FF]" />
          <span>{currentDateTime || 'Loading time...'}</span>
        </div>
      </div>

      <div className="space-y-4 pt-4 border-t border-slate-100">
        {(() => {
          const planActive = isPlanActive(user);
          const isPaid = isAnyActivePaidPlan(user);
          return (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">CURRENT PLAN</p>
                  <span className="text-xs font-black text-slate-800 tracking-wide">
                    {planActive && user?.activePlan?.name ? user.activePlan.name : (planActive && user?.plan ? user.plan : 'FREE PLAN')}
                  </span>
                </div>
                <button 
                  onClick={() => router.push('/vendor/upgrade')}
                  className="bg-gradient-to-r from-[#0066FF] to-[#00b2fe] hover:opacity-95 text-white text-[9px] font-black px-3.5 py-2 rounded-xl uppercase tracking-widest transition-all shadow-sm shadow-[#0066FF]/10 cursor-pointer shrink-0"
                >
                  UPGRADE PRO
                </button>
              </div>
              {isPaid && (
                <div className="grid grid-cols-2 gap-2 bg-[#f4f7fc] p-2.5 rounded-xl border border-slate-100">
                  <div>
                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider">PLAN START</p>
                    <p className="text-[10px] font-extrabold text-slate-700 mt-0.5">
                      {user?.planStartDate ? formatPlanDate(user.planStartDate) : 'N/A'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider">PLAN END</p>
                    <p className="text-[10px] font-extrabold text-emerald-700 mt-0.5">
                      {user?.planEndDate ? formatPlanDate(user.planEndDate) : 'N/A'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        <div className="flex items-center justify-between gap-2 pt-4 border-t border-slate-100">
          <div>
            <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">CURRENT WALLET</p>
            <span className={`text-xs font-black tracking-wide ${
              user?.walletBalance && user.walletBalance > 0 ? 'text-[#0066FF]' : (user?.preApprovedAmount > 0 ? 'text-blue-500' : 'text-red-550')
            }`}>
              {user?.walletBalance && user.walletBalance > 0 
                ? `₹ ${user.walletBalance.toLocaleString('en-IN')}` 
                : (user?.preApprovedAmount > 0 
                    ? `Upto ₹ ${user.preApprovedAmount.toLocaleString('en-IN')}` 
                    : 'Not Approved')}
            </span>
          </div>
          <button className="border border-[#0066FF]/20 hover:bg-[#0066FF]/5 text-[#0066FF] text-[9px] font-black px-3.5 py-2 rounded-xl uppercase tracking-widest transition-all cursor-pointer">
            view more
          </button>
        </div>
        <div 
          onClick={() => router.push('/vendor/wallet-ledger')}
          className="flex items-center justify-between gap-2 pt-4 border-t border-slate-100 cursor-pointer hover:bg-slate-50/80 p-1.5 rounded-xl transition-all group"
          title="Click to view detailed LS Score Audit & Summary Breakdown"
        >
          {(() => {
            const score = user?.creditScore ?? 100;
            let colorClass = 'text-green-600';
            let badgeClass = 'bg-green-50 text-green-600';
            let badgeText = 'Active';

            if (score < 40) {
              colorClass = 'text-rose-600';
              badgeClass = 'bg-rose-50 text-rose-600 border border-rose-200';
              badgeText = 'High Risk';
            } else if (score < 80) {
              colorClass = 'text-amber-600';
              badgeClass = 'bg-amber-50 text-amber-600 border border-amber-200';
              badgeText = 'Moderate';
            }

            return (
              <>
                <div>
                  <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">LS SCORE</p>
                  <span className={`text-xs font-black tracking-wide ${colorClass}`}>
                    {score} / 100
                  </span>
                </div>
                <div className={`${badgeClass} text-[9px] font-black px-3.5 py-2 rounded-xl uppercase tracking-widest`}>
                  {badgeText}
                </div>
              </>
            );
          })()}
        </div>
      </div>
    </div>
  );
};

export default UserProfileSection;
