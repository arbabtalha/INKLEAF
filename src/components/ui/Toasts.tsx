import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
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
  const [leaving, setLeaving] = useState(false);
  const dismissTimer = useRef<number | null>(null);
  const duration = toast.tone === 'error' ? 7000 : 4200;

  const dismiss = useCallback(() => {
    if (dismissTimer.current !== null) return;
    setLeaving(true);
    dismissTimer.current = window.setTimeout(() => onDismiss(toast.id), 240);
  }, [onDismiss, toast.id]);

  useEffect(() => {
    const lifetimeTimer = window.setTimeout(dismiss, duration);
    return () => {
      window.clearTimeout(lifetimeTimer);
      if (dismissTimer.current !== null) window.clearTimeout(dismissTimer.current);
    };
  }, [dismiss, duration]);

  return (
    <div
      className={`toast toast--${toast.tone}${leaving ? ' is-leaving' : ''}`}
      style={{ '--toast-duration': `${duration}ms` } as CSSProperties}
      role={toast.tone === 'error' ? 'alert' : 'status'}
    >
      <Icon name={ICONS[toast.tone]} size={16} />
      <span className="toast__text">{toast.message}</span>
      <button type="button" className="toast__close" onClick={dismiss} aria-label="Dismiss message">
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
