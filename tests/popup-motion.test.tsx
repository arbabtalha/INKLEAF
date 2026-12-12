import { act, useRef, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { Dialog } from '../src/components/ui/Dialog';
import { Popover } from '../src/components/ui/Popover';

let host: HTMLDivElement;
let root: Root;
let trigger: HTMLButtonElement;
let onClosed: Mock<() => void>;

beforeEach(() => {
  vi.useFakeTimers();
  host = document.createElement('div');
  document.body.appendChild(host);
  trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.textContent = 'Return focus target';
  document.body.appendChild(trigger);
  trigger.focus();
  root = createRoot(host);
  onClosed = vi.fn<() => void>();
});

afterEach(() => {
  act(() => root?.unmount());
  host.remove();
  trigger.remove();
  vi.useRealTimers();
});

function DialogHarness() {
  const [open, setOpen] = useState(true);
  if (!open) return <span>Dialog closed</span>;
  return (
    <Dialog title="Motion check" onClose={() => { onClosed(); setOpen(false); }}>
      <button type="button">Dialog action</button>
    </Dialog>
  );
}

function PopoverHarness() {
  const [open, setOpen] = useState(true);
  const anchor = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={anchor} type="button" onClick={() => setOpen((value) => !value)}>Toggle options</button>
      <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} width={180} align="center" label="Motion options">
        <button type="button" onClick={() => setOpen(false)}>Choose an option</button>
      </Popover>
    </>
  );
}

describe('popup and close-control motion', () => {
  it('animates a dialog out once, then restores focus to the opener', async () => {
    await act(async () => root.render(<DialogHarness />));
    const close = document.body.querySelector<HTMLButtonElement>('.dialog__close');
    expect(close).toBeTruthy();

    await act(async () => {
      close?.click();
      close?.click();
    });
    expect(document.body.querySelector('.dialog-backdrop')?.classList.contains('is-closing')).toBe(true);
    expect(onClosed).not.toHaveBeenCalled();

    await act(async () => { vi.advanceTimersByTime(200); });
    expect(onClosed).toHaveBeenCalledTimes(1);
    expect(document.body.querySelector('.dialog')).toBeFalsy();
    expect(document.activeElement).toBe(trigger);
  });

  it('dismisses from the backdrop but not from an inside press', async () => {
    await act(async () => root.render(<DialogHarness />));
    const dialog = document.body.querySelector('.dialog');
    const backdrop = document.body.querySelector('.dialog-backdrop');
    await act(async () => dialog?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
    expect(backdrop?.classList.contains('is-closing')).toBe(false);
    await act(async () => backdrop?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
    expect(backdrop?.classList.contains('is-closing')).toBe(true);
    await act(async () => { vi.advanceTimersByTime(200); });
    expect(document.body.querySelector('.dialog')).toBeFalsy();
  });

  it('uses the same dialog exit for Escape and skips motion when reduced motion is requested', async () => {
    await act(async () => root.render(<DialogHarness />));
    await act(async () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(document.body.querySelector('.dialog')?.classList.contains('is-closing')).toBe(true);
    await act(async () => { vi.advanceTimersByTime(200); });
    expect(onClosed).toHaveBeenCalledTimes(1);

    onClosed.mockClear();
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
      matches: query.includes('prefers-reduced-motion: reduce'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    await act(async () => {
      root.render(null);
      root.render(<DialogHarness key="reduced-motion" />);
    });
    const close = document.body.querySelector<HTMLButtonElement>('.dialog__close');
    await act(async () => close?.click());
    expect(onClosed).toHaveBeenCalledTimes(1);
    expect(document.body.querySelector('.dialog')).toBeFalsy();
  });

  it('plays a short popover exit and makes the closing surface inert', async () => {
    await act(async () => root.render(<PopoverHarness />));
    const toggle = host.querySelector<HTMLButtonElement>('button');
    await act(async () => toggle?.click());

    const popup = document.body.querySelector('.popover');
    expect(popup?.classList.contains('is-closing')).toBe(true);
    expect(popup?.hasAttribute('inert')).toBe(true);
    await act(async () => { vi.advanceTimersByTime(130); });
    expect(document.body.querySelector('.popover')).toBeFalsy();
  });

  it('grows from the trigger edge and flips its origin when positioned above the anchor', async () => {
    await act(async () => root.render(<PopoverHarness />));
    const anchor = host.querySelector<HTMLButtonElement>('button');
    const popup = document.body.querySelector<HTMLElement>('.popover');
    vi.spyOn(anchor!, 'getBoundingClientRect').mockReturnValue({
      x: 80, y: 750, left: 80, right: 120, top: 750, bottom: 770, width: 40, height: 20,
      toJSON: () => ({}),
    } as DOMRect);
    await act(async () => window.dispatchEvent(new Event('resize')));

    expect(popup?.style.transformOrigin).toBe('90px 24px');
    expect(popup?.style.top).toBe('720px');
  });

  it('returns focus to the anchor when a popup action closes its surface', async () => {
    await act(async () => root.render(<PopoverHarness />));
    const option = document.body.querySelector<HTMLButtonElement>('.popover button');
    const anchor = host.querySelector<HTMLButtonElement>('button');
    expect(document.activeElement).toBe(option);

    await act(async () => option?.click());
    expect(document.activeElement).toBe(anchor);
    expect(document.body.querySelector('.popover')?.classList.contains('is-closing')).toBe(true);
    await act(async () => { vi.advanceTimersByTime(130); });
    expect(document.body.querySelector('.popover')).toBeFalsy();
  });

  it('cancels a closing popover if its trigger reopens it before exit completes', async () => {
    await act(async () => root.render(<PopoverHarness />));
    const toggle = host.querySelector<HTMLButtonElement>('button');
    await act(async () => toggle?.click());
    act(() => { vi.advanceTimersByTime(50); });
    await act(async () => toggle?.click());

    expect(document.body.querySelector('.popover')?.classList.contains('is-closing')).toBe(false);
    await act(async () => { vi.advanceTimersByTime(130); });
    expect(document.body.querySelector('.popover')).toBeTruthy();
  });
});
