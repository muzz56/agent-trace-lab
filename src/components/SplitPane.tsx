import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';

interface Props {
  left: ReactNode;
  right: ReactNode;
  storageKey: string;
  initial?: number;
  min?: number;
  max?: number;
  rightLabel: string;
}

/** Two panes with a draggable, keyboard-operable divider. The right pane's width is remembered. */
export function SplitPane({ left, right, storageKey, initial = 420, min = 320, max = 720, rightLabel }: Props) {
  const [width, setWidth] = useState(() => {
    const saved = Number(localStorage.getItem(storageKey));
    return Number.isFinite(saved) && saved >= min && saved <= max ? saved : initial;
  });
  const [dragging, setDragging] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, String(Math.round(width)));
    } catch {
      /* ignore */
    }
  }, [storageKey, width]);

  const clamp = useCallback((w: number) => Math.max(min, Math.min(max, w)), [min, max]);

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging || !root.current) return;
    const r = root.current.getBoundingClientRect();
    setWidth(clamp(r.right - e.clientX));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 64 : 16;
    if (e.key === 'ArrowLeft') setWidth((w) => clamp(w + step));
    else if (e.key === 'ArrowRight') setWidth((w) => clamp(w - step));
    else if (e.key === 'Home') setWidth(max);
    else if (e.key === 'End') setWidth(min);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div ref={root} className={`flex min-h-0 flex-1 ${dragging ? 'cursor-col-resize select-none' : ''}`}>
      <div className="min-w-0 flex-1">{left}</div>
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={`Resize ${rightLabel}`}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={Math.round(width)}
        tabIndex={0}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
        onDoubleClick={() => setWidth(initial)}
        onKeyDown={onKey}
        className="group relative w-2.5 shrink-0 cursor-col-resize focus-visible:outline-none"
      >
        {/* 24px hit area over the 10px gutter */}
        <span aria-hidden="true" className="absolute inset-y-0 -right-[7px] -left-[7px] z-20" />
        <span
          className={`absolute top-1/2 left-1/2 h-10 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full transition-[background-color,scale] ${
            dragging ? 'scale-y-160 bg-brand-line' : 'bg-transparent group-hover:bg-line-strong group-focus-visible:scale-y-160 group-focus-visible:bg-brand-line'
          }`}
        />
      </div>
      <div className="min-h-0 shrink-0" style={{ width }}>
        {right}
      </div>
    </div>
  );
}
