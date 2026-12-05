"use client";
import React, { useMemo } from 'react';
import { SmartPicker, SmartPickerItem } from './SmartPicker';

export interface Option {
  id: string;
  name: string;
  price?: number;
  subtext?: string;
}

export interface LocalTableSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (option: Option) => void;
  options: Option[];
  title?: string;
  placeholder?: string;
}

export function LocalTableSearchModal({
  isOpen,
  onClose,
  onSelect,
  options,
  title = 'Smart Search',
  placeholder = 'Type to search...',
}: LocalTableSearchModalProps) {
  const items: SmartPickerItem[] = useMemo(() => {
    return (options || []).map((opt) => ({
      id: opt.id,
      title: opt.name,
      description: opt.subtext,
      meta:
        opt.price !== undefined
          ? `₹${Number(opt.price).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
          : undefined,
      raw: opt,
    }));
  }, [options]);

  return (
    <SmartPicker
      isOpen={isOpen}
      onClose={onClose}
      mode="modal"
      selection="single"
      title={title}
      placeholder={placeholder}
      source={items}
      recentsKey={`local_${title.toLowerCase().replace(/\s+/g, '_')}`}
      allowCustom={true}
      onCustomAdd={(text) => {
        onSelect({
          id: `custom_${Date.now()}`,
          name: text,
        });
      }}
      onSelect={(item) => {
        onSelect(item.raw || { id: item.id, name: item.title });
      }}
    />
  );
}
