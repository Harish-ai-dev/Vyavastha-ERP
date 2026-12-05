"use client"
import React from 'react'
import { useRouter } from 'next/navigation'
import { Briefcase, Activity, CheckCircle, Clock, ArrowRight } from 'lucide-react'
import { FormRatingBadge } from '@/components/FormRatingBadge';

export default function GeMDashboardPage() {
  const router = useRouter()
  return (
    <div className="animate-fade-in pb-12 flex flex-col gap-8">
      
      {/* Header */}
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2 tracking-tight">GeM Tenders</h1>
          <FormRatingBadge context="tender" className="hidden sm:inline-flex" />
          <p className="text-slate-400 text-sm">Government e-Marketplace Bid Automation & Tracking.</p>
        </div>
        <button 
          onClick={() => router.push('/gem/pipeline')}
          className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl font-bold text-sm shadow-[0_0_20px_rgba(124,58,237,0.3)] transition-all"
        >
          Enter Kanban Pipeline <ArrowRight size={16} />
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {[
          { title: 'Active Bids', value: '12', icon: <Activity size={24} />, bg: 'rgba(59,130,246,0.1)', fg: '#3b82f6' },
          { title: 'Win Rate', value: '68%', icon: <CheckCircle size={24} />, bg: 'rgba(16,185,129,0.1)', fg: '#10b981' },
          { title: 'Total Pipeline', value: '₹4.2 Cr', icon: <Briefcase size={24} />, bg: 'rgba(168,85,247,0.1)', fg: '#a855f7' },
          { title: 'Pending Docs', value: '3', icon: <Clock size={24} />, bg: 'rgba(249,115,22,0.1)', fg: '#f97316' },
        ].map((kpi, idx) => (
          <div key={idx} className="bg-white/[0.03] border border-white/5 backdrop-blur-xl p-6 rounded-2xl flex items-center gap-4 hover:bg-white/[0.05] transition-colors">
            <div className="p-4 rounded-xl" style={{ backgroundColor: kpi.bg, color: kpi.fg }}>
              {kpi.icon}
            </div>
            <div>
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">{kpi.title}</div>
              <div className="text-2xl font-bold text-white">{kpi.value}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Activity */}
      <div className="bg-white/[0.03] border border-white/5 backdrop-blur-xl rounded-2xl overflow-hidden">
        <div className="px-6 py-5 border-b border-white/5">
          <h2 className="text-lg font-bold text-white">Recent Activity</h2>
        </div>
        <div className="divide-y divide-white/5">
          {[
            { tender: 'GEM/2026/B/345211', status: 'Submitted', time: '2 hours ago', color: 'text-emerald-400' },
            { tender: 'GEM/2026/B/992833', status: 'In Prep', time: '5 hours ago', color: 'text-blue-400' },
            { tender: 'GEM/2026/B/112234', status: 'Clarification Needed', time: '1 day ago', color: 'text-orange-400' },
          ].map((row, idx) => (
            <div key={idx} className="px-6 py-4 flex justify-between items-center hover:bg-white/[0.02] cursor-pointer transition-colors">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center border border-white/10">
                  <Briefcase size={16} className="text-slate-400" />
                </div>
                <div>
                  <div className="text-sm font-bold text-white">{row.tender}</div>
                  <div className="text-xs text-slate-500">{row.time}</div>
                </div>
              </div>
              <div className={`text-xs font-bold ${row.color} bg-white/5 px-3 py-1 rounded-full border border-white/5`}>
                {row.status}
              </div>
            </div>
          ))}
        </div>
      </div>

    </div>
  )
}
