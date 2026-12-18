import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';

interface Props {
  /** The pane that keeps a fixed size. */
  sized: ReactNode;
  /** The pane that takes the remaining space. */
  rest: ReactNode;
  /** Where the sized pane sits: before (left/top) or after (right/bottom) the rest. */
  side: 'start' | 'end';
  /** 'row' splits left and right; 'column' splits top and bottom. */
  direction?: 'row' | 'column';
  storageKey: string;
  initial: number;
  min: number;
  max: number;
  /** Smallest size the other pane may shrink to while dragging. */
  minRest?: number;
  /** What the handle resizes, for its accessible name: "Resize the span details". */
  label: string;
  /**
   * Render the rest pane as the page's <main> (with this id) and put the divider inside it,
   * so every focusable part of the page sits in a landmark.
   */
  restMainId?: string;
}

/**
 * Two panes with a 1px hairline divider. Drag the divider, or focus it and use the arrow keys
 * (Shift for bigger steps, Home and End for the limits, Enter to reset). The size is remembered.
 */
export function SplitPane({ sized, rest, side, direction = 'row', storageKey, initial, min, max, minRest = 240, label, restMainId }: Props) {
  const [size, setSize] = useState(() => {
    const saved = Number(localStorage.getItem(storageKey));
    return Number.isFinite(saved) && saved >= min && saved <= max ? saved : initial;
  });
  const [dragging, setDragging] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const row = direction === 'row';

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, String(Math.round(size)));
    } catch {
      /* storage blocked */
    }
  }, [storageKey, size]);

  const clamp = useCallback(
    (s: number) => {
      const r = root.current?.getBoundingClientRect();
      const room = r ? (row ? r.width : r.height) - minRest : max;
      return Math.round(Math.max(min, Math.min(max, room, s)));
    },
    [min, max, minRest, row],
  );

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging || !root.current) return;
    const r = root.current.getBoundingClientRect();
    const pos = row ? e.clientX : e.clientY;
    const raw = side === 'start' ? pos - (row ? r.left : r.top) : (row ? r.right : r.bottom) - pos;
    setSize(clamp(raw));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 64 : 16;
    const grow = row ? (side === 'start' ? 'ArrowRight' : 'ArrowLeft') : side === 'start' ? 'ArrowDown' : 'ArrowUp';
    const shrink = row ? (side === 'start' ? 'ArrowLeft' : 'ArrowRight') : side === 'start' ? 'ArrowUp' : 'ArrowDown';
    if (e.key === grow) setSize((s) => clamp(s + step));
    else if (e.key === shrink) setSize((s) => clamp(s - step));
    else if (e.key === 'Home') setSize(clamp(min));
    else if (e.key === 'End') setSize(clamp(max));
    else if (e.key === 'Enter') setSize(clamp(initial));
    else return;
    e.preventDefault();
    e.stopPropagation();
  };

  const sizedPane = (
    <div className={`min-h-0 min-w-0 overflow-hidden ${row ? 'h-full' : 'w-full'}`} style={{ flex: `0 1 ${size}px` }}>
      {sized}
    </div>
  );
  const handle = (
    <div
      role="separator"
      aria-orientation={row ? 'vertical' : 'horizontal'}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={Math.round(size)}
      aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Home End Enter"
      tabIndex={0}
      data-tip={`${label}: drag, or arrow keys`}
      data-tip-pos="start"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}
      onDoubleClick={() => setSize(clamp(initial))}
      onKeyDown={onKey}
      className={`group z-20 shrink-0 bg-line focus-visible:outline-none ${row ? 'w-px cursor-col-resize' : 'h-px cursor-row-resize'} ${
        restMainId ? `absolute ${row ? 'inset-y-0' : 'inset-x-0'} ${side === 'start' ? (row ? 'left-0' : 'top-0') : row ? 'right-0' : 'bottom-0'}` : 'relative'
      }`}
    >
      {/* Grab area wider than the hairline, centred on it */}
      <span aria-hidden="true" className={`absolute ${row ? 'inset-y-0 -right-[5px] -left-[5px]' : 'inset-x-0 -top-[5px] -bottom-[5px]'}`} />
      {/* Highlight while dragging, hovered or focused: scale only, no layout */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bg-brand-line opacity-0 transition-opacity ${
          row ? 'inset-y-0 left-0 w-px scale-x-300' : 'inset-x-0 top-0 h-px scale-y-300'
        } ${dragging ? 'opacity-100' : 'group-hover:opacity-60 group-focus-visible:opacity-100'}`}
      />
    </div>
  );

  const restPane = restMainId ? (
    <main id={restMainId} tabIndex={-1} className="relative min-h-0 min-w-0 flex-1 focus:outline-none">
      {rest}
      {handle}
    </main>
  ) : (
    <div className="min-h-0 min-w-0 flex-1 overflow-hidden">{rest}</div>
  );

  return (
    <div
      ref={root}
      className={`flex min-h-0 min-w-0 flex-1 ${row ? 'flex-row' : 'flex-col'} ${dragging ? `${row ? 'cursor-col-resize' : 'cursor-row-resize'} select-none` : ''}`}
    >
      {side === 'start' ? (
        <>
          {sizedPane}
          {!restMainId && handle}
          {restPane}
        </>
      ) : (
        <>
          {restPane}
          {!restMainId && handle}
          {sizedPane}
        </>
      )}
    </div>
  );
}
