import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';

export interface DialogProps {
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
  eyebrow?: string;
  fullScreen?: boolean;
}

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Dialog({ title, description, onClose, children, footer, width = 520, eyebrow, fullScreen = false }: DialogProps) {
  const surface = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const [closing, setClosing] = useState(false);
  const closeTimer = useRef<number | null>(null);
  const closeStarted = useRef(false);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const requestCloseRef = useRef<() => void>(() => undefined);

  const requestClose = useCallback(() => {
    if (closeStarted.current) return;
    closeStarted.current = true;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (reduced) {
      closeRef.current();
      return;
    }
    setClosing(true);
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = null;
      closeRef.current();
    }, 200);
  }, []);
  requestCloseRef.current = requestClose;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const node = surface.current;
    const first = node?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? node)?.focus({ preventScroll: true });

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        requestCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !node) return;
      const focusable = [...node.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
      if (!focusable.length) return;
      const firstEl = focusable[0];
      const lastEl = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === firstEl) {
        event.preventDefault();
        lastEl.focus();
      } else if (!event.shiftKey && document.activeElement === lastEl) {
        event.preventDefault();
        firstEl.focus();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
      previous?.focus?.({ preventScroll: true });
    };
    // Mount once: the shell re-renders on every autosave tick and must not
    // steal focus back to the first field while the user is typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return createPortal(
    <div className={`dialog-backdrop${closing ? ' is-closing' : ''}`} onMouseDown={(event) => event.target === event.currentTarget && requestClose()}>
      <div
        className={`dialog${fullScreen ? ' dialog--full-screen' : ''}${closing ? ' is-closing' : ''}`}
        style={{ width: fullScreen ? undefined : width }}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        ref={surface}
        tabIndex={-1}
      >
        <header className="dialog__head">
          <div>
            {eyebrow ? <div className="dialog__eyebrow">{eyebrow}</div> : null}
            <h2 className="dialog__title" id={titleId}>
              {title}
            </h2>
            {description ? (
              <p className="dialog__desc" id={descriptionId}>
                {description}
              </p>
            ) : null}
          </div>
          <button type="button" className="icon-btn dialog__close" onClick={requestClose} aria-label="Close dialog">
            <Icon name="x-lg" />
          </button>
        </header>
        <div className="dialog__body">{children}</div>
        {footer ? <footer className="dialog__foot">{footer}</footer> : null}
      </div>
    </div>,
    document.body,
  );
}
