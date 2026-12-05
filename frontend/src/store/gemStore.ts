import { create } from 'zustand'

export interface GeMChecklist {
  emd_proof_uploaded: boolean
  mii_certificate_uploaded: boolean
  non_blacklisting_uploaded: boolean
  oem_authorization_uploaded: boolean
  turnover_certificate_uploaded: boolean
  atc_accepted: boolean
}

export interface GeMTender {
  id: string
  bid_number: string
  title: string
  department: string
  emd_amount: number
  due_date: string
  status: 'DISCOVERY' | 'PREP' | 'SUBMITTED' | 'EVALUATION' | 'AWARDED' | 'LOST'
  checklist: GeMChecklist
}

interface GeMState {
  tenders: GeMTender[]
  fetchTenders: () => Promise<void>
  updateStatus: (id: string, status: GeMTender['status']) => void
}

export const useGeMStore = create<GeMState>((set, get) => ({
  tenders: [],
  
  fetchTenders: async () => {
    // In production, hits GET /api/v2/gem/tenders
    set({ tenders: [] })
  },
  
  updateStatus: (id, newStatus) => {
    // In production, hits PUT /api/v2/gem/tenders/{id}/status
    set((state) => ({
      tenders: state.tenders.map(t => 
        t.id === id ? { ...t, status: newStatus } : t
      )
    }))
  }
}))
