import { useEffect } from 'react';

/**
 * One delegated React effect for every button. The whole button stretches;
 * text nodes are never split, so Urdu joining and Arabic shaping stay intact.
 */
export function useLiquidButtonFx(): void {
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let timer = 0;
    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest('button') : null;
      if (!target) return;
      window.clearTimeout(timer);
      target.classList.remove('fx-stretch', 'is-fx-active');
      // Restart the CSS animation without touching the button's contents.
      void target.offsetWidth;
      target.classList.add('fx-stretch', 'is-fx-active');
      timer = window.setTimeout(() => target.classList.remove('is-fx-active'), 700);
    };
    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.clearTimeout(timer);
    };
  }, []);
}
