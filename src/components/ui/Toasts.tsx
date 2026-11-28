import { useEffect } from 'react';
import { Icon } from './Icon';
import type { Tone } from '../../app/types';

export interface ToastItem {
  id: number;
  message: string;
  tone: Tone;
}

const ICONS: Record<Tone, string> = {
  neutral: 'info-circle',
  info: 'info-circle',
  success: 'check-circle',
  error: 'exclamation-circle',
};

function Toast({ toast, onDismiss }: { toast: ToastItem; onDismiss: (id: number) => void }) {
  useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(toast.id), toast.tone === 'error' ? 7000 : 4200);
    return () => window.clearTimeout(timer);
  }, [toast.id, toast.tone, onDismiss]);

  return (
    <div className={`toast toast--${toast.tone}`} role={toast.tone === 'error' ? 'alert' : 'status'}>
      <Icon name={ICONS[toast.tone]} size={15} />
      <span className="toast__text">{toast.message}</span>
      <button type="button" className="toast__close" onClick={() => onDismiss(toast.id)} aria-label="Dismiss message">
        <Icon name="x-lg" size={12} />
      </button>
    </div>
  );
}

export function ToastStack({ items, onDismiss }: { items: ToastItem[]; onDismiss: (id: number) => void }) {
  return (
    <div className="toast-stack" aria-live="polite" aria-atomic="false">
      {items.map((toast) => (
        <Toast key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
