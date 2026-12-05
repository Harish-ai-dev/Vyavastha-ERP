"use client"
import { FormRatingBadge } from '@/components/FormRatingBadge';
import React, { useEffect } from 'react'
import { useGeMStore, GeMTender } from '@/store/gemStore'
import Link from 'next/link'
import toast from 'react-hot-toast';

export default function GeMPipelinePage() {
  const { tenders, fetchTenders, updateStatus } = useGeMStore()

  useEffect(() => {
    fetchTenders()
  }, [])

  const columns = ['DISCOVERY', 'PREP', 'SUBMITTED', 'EVALUATION', 'AWARDED', 'LOST'] as const

  const handleDragStart = (e: React.DragEvent, id: string) => {
    e.dataTransfer.setData('tenderId', id)
  }

  const handleDrop = (e: React.DragEvent, newStatus: GeMTender['status']) => {
    const tenderId = e.dataTransfer.getData('tenderId')
    
    // Check Compliance Guardrail
    const tender = tenders.find(t => t.id === tenderId)
    if (newStatus === 'SUBMITTED' && tender) {
      const isCompliant = Object.values(tender.checklist).every(v => v === true)
      if (!isCompliant) {
        toast.error("COMPLIANCE BLOCK: You cannot move this tender to 'SUBMITTED' because mandatory documents are missing in the checklist.");
        return;
      }
    }
    
    updateStatus(tenderId, newStatus)
  }

  return (
    <div className="p-6 h-screen flex flex-col">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold text-slate-800">GeM Tender Pipeline</h1>
        <FormRatingBadge context="gem" />
      </div>
      
      <div className="flex gap-4 flex-1 overflow-x-auto pb-4">
        {columns.map(col => (
          <div 
            key={col}
            className="flex-shrink-0 w-80 bg-slate-100 rounded-xl p-4 flex flex-col"
            onDragOver={e => e.preventDefault()}
            onDrop={e => handleDrop(e, col)}
          >
            <h2 className="font-bold text-slate-700 mb-4">{col} ({tenders.filter(t => t.status === col).length})</h2>
            
            <div className="flex-1 space-y-3 overflow-y-auto">
              {tenders.filter(t => t.status === col).map(t => (
                <div 
                  key={t.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, t.id)}
                  className="bg-white p-4 rounded-lg shadow-sm border cursor-move hover:shadow-md transition-shadow"
                >
                  <div className="text-xs font-bold text-blue-600 mb-1">{t.bid_number}</div>
                  <div className="font-medium mb-2">{t.title}</div>
                  <div className="text-sm text-slate-500">{t.department}</div>
                  
                  <div className="mt-4 pt-3 border-t flex justify-between items-center">
                    <span className="text-xs font-semibold text-orange-600">EMD: ₹{t.emd_amount.toLocaleString()}</span>
                    <Link href={`/gem/${t.id}/docs`} className="bg-slate-900 text-white text-xs px-3 py-1 rounded hover:bg-black">
                      Docs & Checklist
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
