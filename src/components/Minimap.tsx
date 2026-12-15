import { useRef, type PointerEvent } from 'react';
import type { View } from '../trace/axis';
import type { Row } from '../trace/metrics';
import { CAT_VAR, categoryOf } from './kinds';

interface Props {
  rows: Row[];
  duration: number;
  time: number;
  view: View;
  onView: (v: View) => void;
}

type Drag =
  | { mode: 'pan'; offset: number }
  | { mode: 'left' | 'right' }
  | { mode: 'brush'; from: number; startX: number };

const H = 36;

/**
 * Overview of the whole run. The bright window is the part shown in the timeline:
 * drag it to pan, drag its edges to resize, drag elsewhere to select a new range, double-click to fit.
 */
export function Minimap({ rows, duration, time, view, onView }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const pct = (t: number) => (t / duration) * 100;
  const rowH = Math.max(1.5, Math.min(4, (H - 8) / Math.max(1, rows.length)));
  const gap = rows.length > 1 ? (H - 8 - rowH * rows.length) / (rows.length - 1) : 0;
  const isFull = view.start <= 0 && view.end >= duration;

  const toMs = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    return Math.max(0, Math.min(duration, ((clientX - r.left) / r.width) * duration));
  };

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = (e.target as HTMLElement).dataset.part;
    const ms = toMs(e.clientX);
    e.currentTarget.setPointerCapture(e.pointerId);
    if (!isFull && (target === 'left' || target === 'right')) drag.current = { mode: target };
    else if (!isFull && target === 'window') drag.current = { mode: 'pan', offset: ms - view.start };
    else drag.current = { mode: 'brush', from: ms, startX: e.clientX };
  };

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const ms = toMs(e.clientX);
    const span = view.end - view.start;
    if (d.mode === 'pan') onView({ start: ms - d.offset, end: ms - d.offset + span });
    else if (d.mode === 'left') onView({ start: Math.min(ms, view.end - 200), end: view.end });
    else if (d.mode === 'right') onView({ start: view.start, end: Math.max(ms, view.start + 200) });
    else if (d.mode === 'brush' && Math.abs(e.clientX - d.startX) > 4) onView({ start: Math.min(d.from, ms), end: Math.max(d.from, ms) });
  };

  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (d?.mode === 'brush' && Math.abs(e.clientX - d.startX) <= 4) {
      const span = view.end - view.start;
      onView({ start: d.from - span / 2, end: d.from + span / 2 });
    }
  };

  return (
    <div className="relative">
      <div
        ref={ref}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={() => (drag.current = null)}
        onDoubleClick={() => onView({ start: 0, end: duration })}
        className="relative cursor-crosshair touch-none select-none overflow-hidden rounded-md border border-line bg-surface-2"
        style={{ height: H }}
        role="img"
        aria-label={`Overview of the run. Showing ${Math.round(pct(view.start))}% to ${Math.round(pct(view.end))}% of the timeline.`}
      >
        {rows.map((r, i) => (
          <span
            key={r.span.id}
            className="absolute rounded-full"
            style={{
              left: `${pct(r.span.startMs)}%`,
              width: `max(2px, ${pct(r.span.durationMs)}%)`,
              top: 4 + i * (rowH + gap),
              height: rowH,
              background: CAT_VAR[categoryOf(r.span)],
              opacity: r.span.startMs > time ? 0.35 : 0.9,
            }}
          />
        ))}
        <span className="pointer-events-none absolute inset-y-0 w-px bg-brand-line" style={{ left: `${pct(time)}%` }} />
        {!isFull && (
          <>
            <span className="pointer-events-none absolute inset-y-0 left-0 bg-bg/60" style={{ width: `${pct(view.start)}%` }} />
            <span className="pointer-events-none absolute inset-y-0 right-0 bg-bg/60" style={{ width: `${100 - pct(view.end)}%` }} />
          </>
        )}
        <span
          data-part="window"
          className={`absolute inset-y-0 border-x ${
            isFull ? 'border-transparent' : 'cursor-grab border-fg-2 bg-fg/[0.04] active:cursor-grabbing'
          }`}
          style={{ left: `${pct(view.start)}%`, width: `${pct(view.end - view.start)}%` }}
        >
          <span data-part="left" className="absolute inset-y-0 -left-1.5 w-3 cursor-ew-resize" />
          <span data-part="right" className="absolute inset-y-0 -right-1.5 w-3 cursor-ew-resize" />
        </span>
      </div>
    </div>
  );
}
