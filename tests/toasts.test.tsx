import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { ToastStack, type ToastItem } from '../src/components/ui/Toasts';

let host: HTMLDivElement;
let root: Root;
let dismiss: Mock<(id: number) => void>;

const item: ToastItem = { id: 41, message: 'Saved successfully', tone: 'success' };

beforeEach(() => {
  vi.useFakeTimers();
  host = document.createElement('div');
  document.body.appendChild(host);
  dismiss = vi.fn<(id: number) => void>();
  root = createRoot(host);
});

afterEach(() => {
  act(() => root?.unmount());
  host.remove();
  vi.useRealTimers();
});

describe('toast lifecycle motion', () => {
  it('plays the exit state before removing a toast dismissed by the user', async () => {
    await act(async () => root.render(<ToastStack items={[item]} onDismiss={dismiss} />));
    const close = host.querySelector<HTMLButtonElement>('.toast__close');

    await act(async () => close?.click());
    expect(host.querySelector('.toast')?.classList.contains('is-leaving')).toBe(true);
    expect(dismiss).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(240));
    expect(dismiss).toHaveBeenCalledWith(item.id);
  });

  it('plays the same exit before auto-dismissing and preserves the longer error hold', async () => {
    await act(async () => root.render(<ToastStack items={[item]} onDismiss={dismiss} />));
    act(() => vi.advanceTimersByTime(4200));
    expect(host.querySelector('.toast')?.classList.contains('is-leaving')).toBe(true);
    act(() => vi.advanceTimersByTime(240));
    expect(dismiss).toHaveBeenCalledWith(item.id);

    act(() => root.render(<ToastStack items={[{ ...item, id: 42, tone: 'error' }]} onDismiss={dismiss} />));
    act(() => vi.advanceTimersByTime(6999));
    expect(dismiss).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(1));
    expect(host.querySelector('.toast')?.classList.contains('is-leaving')).toBe(true);
  });
});
