import { useRef } from 'react';
import type { Margins, PageGeometry } from '../../editor/geometry';

export interface RulerProps {
  geometry: PageGeometry;
  zoom: number;
  onChangeMargins: (margins: Margins) => void;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Horizontal ruler with draggable left and right margin stops. */
export function Ruler({ geometry, zoom, onChangeMargins }: RulerProps) {
  const drag = useRef<{ side: 'left' | 'right'; startX: number; startMargin: number } | null>(null);
  const width = geometry.width * zoom;
  const inch = 96 * zoom;
  const left = geometry.marginLeft * zoom;
  const right = width - geometry.marginRight * zoom;

  const begin = (side: 'left' | 'right', event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    drag.current = {
      side,
      startX: event.clientX,
      startMargin: side === 'left' ? geometry.margins.left : geometry.margins.right,
    };
    const onMove = (moveEvent: PointerEvent) => {
      const state = drag.current;
      if (!state) return;
      const deltaInches = (moveEvent.clientX - state.startX) / zoom / 96;
      const sideLimit = state.side === 'left' ? geometry.width / 96 - geometry.margins.right - 0.4 : geometry.width / 96 - geometry.margins.left - 0.4;
      const next = clamp(state.startMargin + (state.side === 'left' ? deltaInches : -deltaInches), 0.2, Math.max(0.4, sideLimit));
      const rounded = Math.round(next * 4) / 4;
      onChangeMargins(
        state.side === 'left'
          ? { ...geometry.margins, left: rounded }
          : { ...geometry.margins, right: rounded },
      );
    };
    const onUp = () => {
      drag.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const nudge = (side: 'left' | 'right', delta: number) => {
    const next = clamp((side === 'left' ? geometry.margins.left : geometry.margins.right) + delta, 0.2, 3.5);
    const rounded = Math.round(next * 4) / 4;
    onChangeMargins(side === 'left' ? { ...geometry.margins, left: rounded } : { ...geometry.margins, right: rounded });
  };

  const labels: number[] = [];
  const totalInches = Math.floor(geometry.width / 96);
  for (let i = 0; i <= totalInches; i += 1) labels.push(i);

  return (
    <div className="ruler" style={{ width }} aria-label="Ruler">
      <div className="ruler__bar" style={{ ['--inch' as string]: `${inch}px` }} />
      <div className="ruler__margin" style={{ left: 0, width: left }} />
      <div className="ruler__margin" style={{ left: right, width: Math.max(0, width - right) }} />
      {labels.map((label) => (
        <span
          key={label}
          className={`ruler__label${label % 2 === 0 ? ' ruler__label--major' : ''}`}
          style={{ left: label * 96 * zoom }}
        >
          {label}
        </span>
      ))}
      <div
        className="ruler__handle"
        style={{ left }}
        role="slider"
        tabIndex={0}
        aria-label="Left margin"
        aria-valuemin={0.2}
        aria-valuemax={3.5}
        aria-valuenow={geometry.margins.left}
        aria-valuetext={`${geometry.margins.left} inches`}
        onPointerDown={(event) => begin('left', event)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') nudge('left', 0.25);
          if (event.key === 'ArrowLeft') nudge('left', -0.25);
        }}
      />
      <div
        className="ruler__handle"
        style={{ left: right }}
        role="slider"
        tabIndex={0}
        aria-label="Right margin"
        aria-valuemin={0.2}
        aria-valuemax={3.5}
        aria-valuenow={geometry.margins.right}
        aria-valuetext={`${geometry.margins.right} inches`}
        onPointerDown={(event) => begin('right', event)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') nudge('right', -0.25);
          if (event.key === 'ArrowLeft') nudge('right', 0.25);
        }}
      />
    </div>
  );
}
