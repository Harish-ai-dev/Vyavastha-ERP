import { useEffect, useRef } from 'react';
import toast from 'react-hot-toast';

interface KeyboardShortcutProps {
  onSave?: () => void;
  onPrint?: () => void;
  onAddRow?: () => void;
  onSelectParty?: () => void;
  validatePreSave?: () => string | null;
}

export function useKeyboardShortcuts({
  onSave,
  onPrint,
  onAddRow,
  onSelectParty,
  validatePreSave
}: KeyboardShortcutProps) {
  const handlers = useRef({ onSave, onPrint, onAddRow, onSelectParty, validatePreSave });
  
  // Keep handlers fresh without re-binding event listener
  useEffect(() => {
    handlers.current = { onSave, onPrint, onAddRow, onSelectParty, validatePreSave };
  });

  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      const { onSave, onPrint, onAddRow, onSelectParty, validatePreSave } = handlers.current;

      // Ctrl+S or Cmd+S to Save
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        if (onSave) {
          if (validatePreSave) {
            const err = validatePreSave();
            if (err) { toast.error(err); return; }
          }
          onSave();
        }
      }
      
      // Ctrl+P or Cmd+P to Print
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        if (onPrint) onPrint();
      }
      
      // Alt+A to Add Row
      if (e.altKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        if (onAddRow) onAddRow();
      }
      
      // Alt+P to Select Party
      if (e.altKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        if (onSelectParty) onSelectParty();
      }
      
      // Enter to move to next input field
      if (e.key === 'Enter' && document.activeElement) {
        const tagName = document.activeElement.tagName.toLowerCase();
        if (tagName === 'input' || tagName === 'select') {
          e.preventDefault();
          const focusables = Array.from(document.querySelectorAll('.kb-focus, input, select, textarea, [tabindex="0"]')) as HTMLElement[];
          const index = focusables.indexOf(document.activeElement as HTMLElement);
          if (index > -1 && index < focusables.length - 1) {
            focusables[index + 1].focus();
          }
        }
      }
    };
    
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, []);
}
