'use client';

import { useEffect, useRef, useState } from 'react';
import { buttonClass } from '@/lib/ui';

/** Asks the person to type a word before a destructive action goes ahead. */
export function ConfirmDialog({
  open, title, children, confirmWord, confirmLabel, onConfirm, onClose,
}: {
  open: boolean;
  title: string;
  children: React.ReactNode;
  confirmWord: string;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const [typed, setTyped] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // Every time the dialog opens it starts with an empty confirmation box.
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) setTyped('');
  }

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const ok = typed.trim().toLowerCase() === confirmWord.trim().toLowerCase();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button type="button" aria-label="Close dialog" className="absolute inset-0 bg-ink/50" onClick={onClose} tabIndex={-1} />
      <div role="dialog" aria-modal="true" aria-labelledby="cd-title" className="relative w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
        <h2 id="cd-title" className="text-xl font-bold">{title}</h2>
        <div className="mt-2 text-sm text-mute">{children}</div>
        <label htmlFor="cd-input" className="label mt-4">Type <strong>{confirmWord}</strong> to confirm</label>
        <input placeholder={confirmWord} id="cd-input" ref={inputRef} className="field" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className={buttonClass('outline', 'md')}>Cancel</button>
          <button type="button" disabled={!ok} onClick={() => { onConfirm(); onClose(); }} className={buttonClass('danger', 'md')}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}