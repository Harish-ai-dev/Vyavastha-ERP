"use client"
import { FormRatingBadge } from '@/components/FormRatingBadge';
import React from 'react'

export default function DocumentMakerPage() {
  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Document Maker</h1>
        <FormRatingBadge context="document-maker" />
      </div>
      <p className="text-slate-400">
        This module is currently under construction. Please check back later.
      </p>
    </div>
  )
}
