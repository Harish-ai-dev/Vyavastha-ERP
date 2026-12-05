import { create } from 'zustand'

export interface LedgerAccount {
  id: string
  name: string
  account_type: 'ASSET' | 'LIABILITY' | 'INCOME' | 'EXPENSE'
  balance: number
  account_code?: string
}

interface LedgerState {
  ledgers: LedgerAccount[]
  
  // Actions
  fetchLedgers: () => Promise<void>
}

export const useLedgerStore = create<LedgerState>((set) => ({
  ledgers: [],

  fetchLedgers: async () => {
    // Real implementation would hit GET /api/v2/accounting/ledgers
    // const res = await fetch('/api/v2/accounting/ledgers')
    // const data = await res.json()
    // set({ ledgers: data })
  }
}))
