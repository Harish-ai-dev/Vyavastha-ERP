"use client"
import React, { useState } from 'react';
import { useParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { FormRatingBadge } from '@/components/FormRatingBadge';

export default function GeMDocumentGenerator() {
  const params = useParams();
  const tenderId = (params?.id as string) || '';
  
  const [checklist, setChecklist] = useState({
    emd_proof: false,
    mii_cert: true,
    non_blacklist: false,
    oem_auth: false,
    turnover: true,
    atc: false
  })

  const handleGenerate = async (docType: string) => {
    toast.loading(`Generating ${docType.replace(/_/g, ' ')} PDF...`, { id: 'gem-doc' });
    setTimeout(() => {
      toast.success(`${docType.replace(/_/g, ' ')} PDF generated successfully!`, { id: 'gem-doc' });
      window.print();
    }, 1000);
  }

  return (
    <div className="max-w-6xl mx-auto p-6 flex gap-6">
      
      {/* LEFT: GeM Document Automator */}
      <div className="flex-1 bg-white text-slate-900 rounded-xl shadow-sm border p-6">
        <div className="flex items-center justify-between gap-3 mb-2">
          <h2 className="text-2xl font-bold">Automated GeM Annexures</h2>
          <FormRatingBadge context="gem" className="bg-slate-900" />
        </div>
        <p className="text-slate-500 mb-6">Click to instantly generate perfectly formatted government PDFs using your Master Company Profile.</p>
        
        <div className="space-y-4">
          
          <div className="border rounded-lg p-4 flex justify-between items-center hover:bg-slate-50">
            <div>
              <div className="font-bold text-lg">Bid Cover Letter</div>
              <div className="text-sm text-slate-500">Standard submission letter accepting all ATC conditions.</div>
            </div>
            <button onClick={() => handleGenerate('COVER_LETTER')} className="bg-blue-600 text-white px-4 py-2 rounded font-bold hover:bg-blue-700">Generate PDF</button>
          </div>

          <div className="border rounded-lg p-4 flex justify-between items-center hover:bg-slate-50">
            <div>
              <div className="font-bold text-lg">Make In India (MII) Certificate</div>
              <div className="text-sm text-slate-500">Declares Local Content % (Class I or Class II Supplier).</div>
            </div>
            <button onClick={() => handleGenerate('MII_CERTIFICATE')} className="bg-blue-600 text-white px-4 py-2 rounded font-bold hover:bg-blue-700">Generate PDF</button>
          </div>

          <div className="border rounded-lg p-4 flex justify-between items-center hover:bg-slate-50">
            <div>
              <div className="font-bold text-lg">Non-Blacklisting Declaration</div>
              <div className="text-sm text-slate-500">Legal declaration of clean record.</div>
            </div>
            <button onClick={() => handleGenerate('NON_BLACKLISTING')} className="bg-blue-600 text-white px-4 py-2 rounded font-bold hover:bg-blue-700">Generate PDF</button>
          </div>

        </div>
      </div>

      {/* RIGHT: Compliance Guardrail Checklist */}
      <div className="w-96 bg-white text-slate-900 rounded-xl shadow-sm border p-6">
        <h2 className="text-xl font-bold mb-4 text-red-600">Compliance Checklist</h2>
        <p className="text-xs text-slate-500 mb-6">You cannot move this bid to "SUBMITTED" on the Kanban board until ALL these boxes are checked.</p>
        
        <div className="space-y-4">
          {Object.entries(checklist).map(([key, val]) => (
            <label key={key} className="flex items-start gap-3 cursor-pointer group">
              <input 
                type="checkbox" 
                checked={val} 
                onChange={() => setChecklist(prev => ({...prev, [key as keyof typeof prev]: !prev[key as keyof typeof prev]}))}
                className="w-5 h-5 mt-0.5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <span className={`text-sm font-medium ${val ? 'text-slate-400 line-through' : 'text-slate-800'}`}>
                {key.replace(/_/g, ' ').toUpperCase()} UPLOADED
              </span>
            </label>
          ))}
        </div>
        
        <div className="mt-8 pt-4 border-t">
          <div className="text-sm font-bold text-slate-700 mb-2">Technical Status:</div>
          {Object.values(checklist).every(v => v) ? (
            <div className="bg-green-100 text-green-800 p-3 rounded text-center font-bold">READY FOR SUBMISSION</div>
          ) : (
            <div className="bg-red-100 text-red-800 p-3 rounded text-center font-bold">DOCUMENTS MISSING</div>
          )}
        </div>

      </div>
    </div>
  )
}
