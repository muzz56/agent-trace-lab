import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { formatTick, ticks as computeTicks, type View } from '../trace/axis';
import { formatMs } from '../trace/metrics';

interface Props {
  view: View;
  width: number;
  duration: number;
  time: number;
  onSeek: (t: number) => void;
  onScrub: () => void;
}

/** Time ruler with major and minor ticks. Drag to scrub; it is also the keyboard slider for the playhead. */
export function Ruler({ view, width, duration, time, onSeek, onScrub }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const span = view.end - view.start;
  const { step, ticks } = computeTicks(view, width || 600);
  const x = (t: number) => ((t - view.start) / span) * 100;
  const headIn = time >= view.start && time <= view.end;

  const toMs = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    return view.start + ((clientX - r.left) / r.width) * span;
  };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    onScrub();
    onSeek(toMs(e.clientX));
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) onSeek(toMs(e.clientX));
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const small = span / 100;
    const map: Record<string, number> = {
      ArrowLeft: time - small,
      ArrowRight: time + small,
      PageDown: time - span / 10,
      PageUp: time + span / 10,
      Home: 0,
      End: duration,
    };
    if (e.key in map) {
      e.preventDefault();
      e.stopPropagation();
      onScrub();
      onSeek(map[e.key]);
    }
  };

  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label="Playhead position"
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      aria-valuenow={Math.round(time)}
      aria-valuetext={`${formatMs(time)} of ${formatMs(duration)}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onKeyDown={onKeyDown}
      className="relative h-11 cursor-ew-resize touch-none select-none overflow-hidden focus-visible:-outline-offset-2 sm:h-6"
    >
      {ticks.map((tk) => (
        <span key={tk.t} aria-hidden="true" className="absolute bottom-0" style={{ left: `${x(tk.t)}%` }}>
          <span className={`absolute bottom-0 w-px ${tk.major ? 'h-2 bg-fg-3' : 'h-1 bg-line-strong'}`} />
          {tk.major && (
            <span className="absolute bottom-2 left-1 text-[10px] leading-none whitespace-nowrap text-fg-3">
              {formatTick(tk.t, step)}
            </span>
          )}
        </span>
      ))}
      {headIn && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ transform: `translateX(${x(time)}%)` }}>
          <span className="playhead absolute inset-y-0 w-px -translate-x-1/2" />
          <svg width="9" height="7" viewBox="0 0 9 7" className="absolute top-0 -translate-x-1/2">
            <path d="M0 0h9v3L4.5 7 0 3z" fill="var(--brand-line)" />
          </svg>
        </span>
      )}
    </div>
  );
}
