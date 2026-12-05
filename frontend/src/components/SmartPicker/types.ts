import React from 'react';

export interface SmartPickerItem {
  id: string;
  title: string;
  description?: string;
  icon?: React.ReactNode;
  category?: string;
  meta?: React.ReactNode | string;
  keywords?: string[];
  disabled?: boolean;
  raw?: any;
}

export interface SmartPickerGroup {
  id: string;
  title: string;
  items: SmartPickerItem[];
}

export interface SmartPickerPrefix {
  prefix: string;
  label: string;
  hint: string;
}

export interface SmartPickerEmptyAction {
  label: string;
  onClick: (query: string) => void;
}

export interface SmartPickerProps {
  isOpen: boolean;
  onClose: () => void;
  mode?: 'modal' | 'popover' | 'inline';
  selection?: 'single' | 'multi';
  source: SmartPickerItem[] | ((query: string, signal: AbortSignal) => Promise<SmartPickerItem[]>);
  title?: string;
  icon?: React.ReactNode;
  placeholder?: string;
  groups?: boolean;
  recentsKey?: string;
  selectedIds?: string[];
  onSelect?: (item: SmartPickerItem) => void;
  onMultiSelect?: (items: SmartPickerItem[]) => void;
  renderRow?: (item: SmartPickerItem, active: boolean, selected: boolean) => React.ReactNode;
  emptyAction?: SmartPickerEmptyAction;
  createAction?: { label: string; onClick: (query?: string) => void };
  allowCustom?: boolean;
  onCustomAdd?: (text: string) => void;
  anchorEl?: HTMLElement | null;
  prefixes?: SmartPickerPrefix[];
  initialQuery?: string;
  isLoading?: boolean;
  refreshKey?: string | number;
  className?: string;
}
