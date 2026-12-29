import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import App from '../src/app/App';

export let host: HTMLDivElement;
export let root: Root;

export const settle = async (ms = 50) =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });

export const button = (label: string) => document.body.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
export const tab = (label: string) =>
  [...document.querySelectorAll<HTMLButtonElement>('.tab')].find((element) => element.textContent === label);

export const typeInto = (element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string) => {
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value')?.set;
    setter?.call(element, value);
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  });
};

export const clickText = async (text: string, selector = 'button') => {
  const element = [...document.querySelectorAll<HTMLButtonElement>(selector)].find((candidate) => candidate.textContent?.trim() === text);
  await act(async () => element?.click());
  return element;
};

export async function mount(): Promise<void> {
  localStorage.clear();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root.render(<App />);
  });
  await settle(140);
}

export function unmount(): void {
  act(() => root?.unmount());
  host?.remove();
  document.body.innerHTML = '';
}

export async function openPalette(query: string): Promise<void> {
  const searchButton = host.querySelector<HTMLButtonElement>('.title-search');
  await act(async () => searchButton?.click());
  const input = document.body.querySelector<HTMLInputElement>('.palette__search input');
  if (input) {
    typeInto(input, query);
    await settle(20);
  }
}

export async function runPalette(query: string, label: string): Promise<void> {
  await openPalette(query);
  const option = [...document.querySelectorAll<HTMLButtonElement>('.palette__item')].find((element) => element.textContent?.includes(label));
  await act(async () => option?.click());
  await settle(40);
}
