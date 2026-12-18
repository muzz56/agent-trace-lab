import { useEffect, useMemo, useRef, type KeyboardEvent } from 'react';
import type { Trace } from '../trace/schema';
import { formatMs, phaseAt, spanEnd, type Row } from '../trace/metrics';
import { ticks as computeTicks, type View } from '../trace/axis';
import { useWidth } from '../hooks/useWidth';
import { CAT_BG, CAT_ICON, CAT_TEXT, KIND_LABEL, categoryOf, statusText } from './kinds';
import { Ruler } from './Ruler';
import { PlayheadLine } from './ui';

interface Props {
  trace: Trace;
  rows: Row[];
  duration: number;
  time: number;
  view: View;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onSeek: (t: number) => void;
  onScrub: () => void;
}

const LABEL_W = 272;

export function Waterfall({ trace, rows, duration, time, view, selectedId, onSelect, onSeek, onScrub }: Props) {
  const [trackRef, trackW] = useWidth<HTMLDivElement>();
  const listRef = useRef<HTMLOListElement>(null);
  const span = view.end - view.start;
  const pct = (t: number) => ((t - view.start) / span) * 100;
  const { ticks } = useMemo(() => computeTicks(view, trackW || 600), [view, trackW]);
  const spanById = useMemo(() => new Map(trace.spans.map((s) => [s.id, s])), [trace]);

  // Keep the selected row in view when it changes from the keyboard (j/k) or the palette.
  // Only after the user has done something: a deep link or the default selection
  // must not jump the page past the header on a phone.
  useEffect(() => {
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-span="${CSS.escape(selectedId ?? '')}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [selectedId]);

  const onRowKey = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const move = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!move) return;
    e.preventDefault();
    const next = rows[Math.max(0, Math.min(rows.length - 1, index + move))];
    onSelect(next.span.id);
    listRef.current?.querySelector<HTMLElement>(`[data-span="${CSS.escape(next.span.id)}"]`)?.focus();
  };

  const playheadIn = time >= view.start && time <= view.end;

  return (
    <div className="relative">
      {/* Header: column title + ruler */}
      <div className="glass sticky top-0 z-10 flex items-end rounded-t-[10px] border-b border-line bg-surface-2 px-3">
        <div className="hidden shrink-0 pr-3 pb-1.5 text-2xs font-medium text-fg-3 sm:block" style={{ width: LABEL_W }}>
          Span <span className="font-mono">({rows.length})</span>
        </div>
        <div ref={trackRef} className="min-w-0 flex-1">
          <Ruler view={view} width={trackW} duration={duration} time={time} onSeek={onSeek} onScrub={onScrub} />
        </div>
      </div>

      <div className="relative">
        {/* Gridlines and playhead across all rows (desktop column layout) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-3 hidden overflow-hidden sm:block"
          style={{ left: LABEL_W + 12 }}
        >
          {ticks
            .filter((t) => t.major)
            .map((t) => (
              <span key={t.t} className="absolute inset-y-0 w-px bg-[var(--grid)]" style={{ left: `${pct(t.t)}%` }} />
            ))}
          {playheadIn && <PlayheadLine pct={pct(time)} className="z-[1]" />}
        </div>

        <ol ref={listRef} aria-label={`Spans in ${trace.title}`} className="relative">
          {rows.map(({ span: s, depth }, index) => {
            const phase = phaseAt(s, time);
            const cat = categoryOf(s);
            const Icon = CAT_ICON[cat];
            const selected = s.id === selectedId;
            const status = statusText(s);
            const retryOf = s.retryOf ? spanById.get(s.retryOf) : undefined;
            const shown = phase === 'pending' ? 0 : phase === 'done' ? 1 : (time - s.startMs) / Math.max(1, s.durationMs);
            const left = pct(s.startMs);
            const width = (s.durationMs / span) * 100;
            const end = pct(spanEnd(s));
            const labelPos: 'right' | 'left' | 'inside' = end < 86 ? 'right' : left > 14 ? 'left' : 'inside';
            const hatched = phase === 'done' && (s.status === 'error' || s.status === 'blocked');
            const sub = [s.server, retryOf ? `retry of ${retryOf.id}` : null, s.note].filter(Boolean).join(' · ');
            const descr = [
              KIND_LABEL[s.kind],
              `starts ${formatMs(s.startMs)}, takes ${formatMs(s.durationMs)}`,
              phase === 'pending' ? 'not reached yet' : phase === 'running' ? 'running' : null,
            ]
              .filter(Boolean)
              .join(', ');

            return (
              <li key={s.id}>
                <button
                  type="button"
                  data-span={s.id}
                  tabIndex={selected ? 0 : -1}
                  aria-current={selected ? 'true' : undefined}
                  onClick={() => onSelect(s.id)}
                  onKeyDown={(e) => onRowKey(e, index)}
                  className={`group relative flex w-full flex-col gap-1 border-b border-line/60 px-3 py-2 text-left transition-colors duration-200 focus-visible:-outline-offset-2 sm:h-9 sm:flex-row sm:items-center sm:gap-0 sm:py-0 ${
                    selected ? 'bg-selected' : 'hover:bg-surface-3'
                  }`}
                >
                  {selected && <span aria-hidden="true" className="playhead absolute inset-y-1 left-0 w-[3px] rounded-r-full" />}
                  {/* Label */}
                  <span
                    className={`flex min-w-0 items-center gap-1.5 sm:w-[272px] sm:shrink-0 sm:pr-3 ${phase === 'pending' ? 'opacity-55' : ''}`}
                  >
                    <span aria-hidden="true" className="flex shrink-0 sm:hidden" style={{ width: Math.min(depth, 3) * 12 }} />
                    <span
                      aria-hidden="true"
                      className="hidden shrink-0 sm:flex"
                      style={{ width: Math.min(depth, 4) * 14 }}
                    >
                      {Array.from({ length: Math.min(depth, 4) }).map((_, i) => (
                        <span key={i} className="h-9 w-[14px] border-l border-line-strong/70" style={{ marginLeft: i === 0 ? 5 : 0 }} />
                      ))}
                    </span>
                    <Icon aria-hidden="true" size={14} strokeWidth={2} className={`shrink-0 ${CAT_TEXT[cat]}`} />
                    <span className="flex min-w-0 flex-1 items-baseline gap-1.5 overflow-hidden">
                      <span className="max-w-full shrink-0 truncate font-mono text-[12.5px] text-fg">{s.name}</span>
                      {sub && <span className="hidden min-w-0 truncate text-2xs text-fg-3 sm:inline">{sub}</span>}
                    </span>
                    {status && (
                      <span
                        className={`ml-auto shrink-0 rounded-[3px] px-1 font-mono text-[10.5px] leading-4 font-medium ${
                          cat === 'error'
                            ? 'bg-danger-soft text-danger'
                            : s.status === 'blocked'
                              ? 'bg-warn-soft text-warn'
                              : 'bg-warn-soft text-warn'
                        }`}
                      >
                        {status}
                      </span>
                    )}
                  </span>
                  {sub && <span className="block truncate pl-5 text-2xs text-fg-3 sm:hidden">{sub}</span>}

                  {/* Track */}
                  <span aria-hidden="true" className="relative block h-4 min-w-0 flex-none overflow-hidden sm:h-full sm:flex-1">
                    <span className="absolute inset-x-0 top-1/2 h-px bg-line/70 sm:hidden" />
                    {/* planned extent */}
                    {phase !== 'done' && (
                      <span
                        className="absolute top-1/2 h-3.5 -translate-y-1/2 rounded-[4px] border border-dashed border-line-strong"
                        style={{ left: `${left}%`, width: `max(3px, ${width}%)` }}
                      />
                    )}
                    {shown > 0 && (
                      <span
                        className={`bar absolute top-1/2 h-3.5 -translate-y-1/2 transition-shadow duration-200 ${CAT_BG[cat]} ${hatched ? 'hatch' : ''} ${
                          s.kind === 'agent' ? 'opacity-50' : ''
                        } ${selected ? 'glow ring-1 ring-fg/80' : ''}`}
                        style={{
                          left: `${left}%`,
                          width: `max(3px, ${width}%)`,
                          // Grows with transform only while the playhead crosses it
                          transform: shown < 1 ? `scaleX(${shown})` : undefined,
                          transformOrigin: 'left center',
                        }}
                      />
                    )}
                    {phase === 'running' && (
                      <span className="pointer-events-none absolute inset-y-0" style={{ left: `${left}%`, width: `${width}%`, transform: `translateX(${shown * 100}%)` }}>
                        <span className="playhead absolute top-1/2 left-0 h-5 w-0.5 -translate-y-1/2 rounded" />
                      </span>
                    )}
                    <span
                      className={`absolute top-1/2 -translate-y-1/2 font-mono text-[10.5px] whitespace-nowrap ${
                        labelPos === 'inside' ? 'rounded-[4px] bg-pop px-1 leading-4 text-fg-2' : 'text-fg-3'
                      }`}
                      style={
                        labelPos === 'right'
                          ? { left: `calc(${Math.max(end, 0)}% + 6px)` }
                          : labelPos === 'left'
                            ? { right: `calc(${100 - left}% + 6px)` }
                            : { left: `calc(${Math.max(left, 0)}% + 6px)` }
                      }
                    >
                      {s.kind === 'agent' || (labelPos === 'inside' && shown < 0.5) ? '' : formatMs(s.durationMs)}
                    </span>
                    {/* mobile playhead */}
                    {playheadIn && <PlayheadLine pct={pct(time)} className="sm:hidden" />}
                  </span>
                  <span className="sr-only">, {descr}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
