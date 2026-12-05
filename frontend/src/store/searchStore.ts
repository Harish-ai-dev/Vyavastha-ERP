import { create } from 'zustand';

export type SearchType = 
  | 'CUSTOMER' | 'PRODUCT' | 'VENDOR' | 'TEMPLATE' | 'SALES_ORDER' | 'PURCHASE_ORDER'
  | 'parties' | 'items' | 'vendors' | 'clients' | 'products' | 'customer' | 'product' | 'vendor' | 'template' | 'templates';

interface SearchState {
  isOpen: boolean;
  type: SearchType | null;
  onSelect: ((item: any) => void) | null;
  
  openSearch: (type: SearchType, onSelect: (item: any) => void) => void;
  closeSearch: () => void;
}

export const useSearchStore = create<SearchState>((set) => ({
  isOpen: false,
  type: null,
  onSelect: null,

  openSearch: (type, onSelect) => set({ isOpen: true, type, onSelect }),
  closeSearch: () => set({ isOpen: false, type: null, onSelect: null })
}));
