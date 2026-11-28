import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useOutsideClose } from './useOutsideClose';

export interface PopoverProps {
  open: boolean;
  onClose: () => void;
  anchor: RefObject<HTMLElement | null>;
  children: ReactNode;
  align?: 'start' | 'end' | 'center';
  width?: number;
  label?: string;
  className?: string;
}

export function Popover({ open, onClose, anchor, children, align = 'start', width, label, className }: PopoverProps) {
  const surface = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ top: number; left: number }>({ top: -9999, left: -9999 });

  useOutsideClose(open, [anchor, surface], onClose);

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const trigger = anchor.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const panelWidth = width ?? surface.current?.offsetWidth ?? 260;
      const panelHeight = surface.current?.offsetHeight ?? 240;
      let left = align === 'end' ? rect.right - panelWidth : align === 'center' ? rect.left + rect.width / 2 - panelWidth / 2 : rect.left;
      left = Math.min(Math.max(10, left), window.innerWidth - panelWidth - 10);
      let top = rect.bottom + 6;
      if (top + panelHeight > window.innerHeight - 10 && rect.top > panelHeight + 20) {
        top = Math.max(10, rect.top - panelHeight - 6);
      }
      setPosition({ top, left });
    };
    place();
    const observer = new ResizeObserver(place);
    if (surface.current) observer.observe(surface.current);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, anchor, align, width]);

  useEffect(() => {
    if (!open) return;
    const panel = surface.current;
    const first = panel?.querySelector<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    first?.focus({ preventScroll: true });
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      ref={surface}
      className={className ? `popover ${className}` : 'popover'}
      style={{ top: position.top, left: position.left, width }}
      role="dialog"
      aria-label={label}
    >
      {children}
    </div>,
    document.body,
  );
}
