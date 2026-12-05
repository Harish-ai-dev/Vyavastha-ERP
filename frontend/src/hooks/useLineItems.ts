import { useState, useCallback } from 'react';

export function useLineItems<T extends { id: string }>(
  initialLines: T[], 
  defaultLine: Omit<T, 'id'>
) {
  const [lines, setLines] = useState<T[]>(initialLines);

  const updateLine = useCallback((i: number, field: keyof T, val: any) => {
    setLines(prev => prev.map((l, idx) => idx === i ? { ...l, [field]: val } : l));
  }, []);

  const addLine = useCallback(() => {
    setLines(prev => [...prev, { id: Date.now().toString(), ...defaultLine } as T]);
  }, [defaultLine]);

  const removeLine = useCallback((i: number) => {
    setLines(prev => prev.filter((_, idx) => idx !== i));
  }, []);

  const dupLine = useCallback((i: number) => {
    setLines(prev => {
      const copy = [...prev];
      copy.splice(i + 1, 0, { ...prev[i], id: Date.now().toString() });
      return copy;
    });
  }, []);

  // Standard line calculation - assuming fields 'quantity', 'unit_price', 'discount_percent' exist.
  const calcLine = useCallback((l: any) => {
    const qty = Number(l.quantity) || 0;
    const price = Number(l.unit_price) || 0;
    const discount = Number(l.discount_percent) || 0;
    const base = qty * price;
    return base - base * (discount / 100);
  }, []);

  const subtotal = lines.reduce((sum, l) => sum + calcLine(l), 0);

  return {
    lines,
    setLines,
    updateLine,
    addLine,
    removeLine,
    dupLine,
    calcLine,
    subtotal
  };
}
