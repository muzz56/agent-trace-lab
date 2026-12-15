import { useMemo } from 'react';
import type { Trace } from '../trace/schema';
import { buildRows, formatMs, phaseAt, spanEnd } from '../trace/metrics';
import { KIND_LABEL, KIND_STYLE, spanLabel, statusBadge } from './kinds';

interface Props {
  trace: Trace;
  duration: number;
  time: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

function niceTicks(duration: number): number[] {
  const steps = [100, 200, 250, 500, 1000, 2000, 2500, 5000, 10_000, 15_000, 20_000, 30_000, 60_000];
  const step = steps.find((s) => duration / s <= 6) ?? 60_000;
  const ticks: number[] = [];
  for (let t = 0; t <= duration; t += step) ticks.push(t);
  return ticks;
}

export function Waterfall({ trace, duration, time, selectedId, onSelect }: Props) {
  const rows = useMemo(() => buildRows(trace), [trace]);
  const ticks = useMemo(() => niceTicks(duration), [duration]);
  const pct = (ms: number) => `${Math.min(100, (ms / duration) * 100)}%`;
  const playheadLeft = pct(time);
  const spanById = useMemo(() => new Map(trace.spans.map((s) => [s.id, s])), [trace]);

  return (
    <div className="rounded-xl border border-indigo-500/20 bg-indigo-950/30">
      {/* Time axis */}
      <div className="hidden border-b border-indigo-500/15 px-3 py-2 sm:grid sm:grid-cols-[15rem_1fr] xl:grid-cols-[18rem_1fr] sm:gap-3">
        <div className="text-xs font-medium text-indigo-200/70">Span</div>
        <div className="relative h-4" aria-hidden="true">
          {ticks.map((t, i) => (
            <span
              key={t}
              className={`absolute font-mono text-[10px] text-indigo-200/60 ${
                i === 0 ? '' : t / duration > 0.94 ? '-translate-x-full' : '-translate-x-1/2'
              }`}
              style={{ left: pct(t) }}
            >
              {formatMs(t)}
            </span>
          ))}
        </div>
      </div>

      <ol className="divide-y divide-indigo-500/10" aria-label={`Spans in ${trace.title}`}>
        {rows.map(({ span, depth }) => {
          const phase = phaseAt(span, time);
          const style = KIND_STYLE[span.kind];
          const badge = statusBadge(span);
          const selected = span.id === selectedId;
          const shownFraction =
            phase === 'pending' ? 0 : phase === 'done' ? 1 : (time - span.startMs) / Math.max(1, span.durationMs);
          const retryOf = span.retryOf ? spanById.get(span.retryOf) : undefined;
          const statusClass =
            phase === 'done' && span.status === 'error'
              ? 'bar-error'
              : phase === 'done' && span.status === 'blocked'
                ? 'bar-blocked'
                : style.bar;
          const descr = [
            KIND_LABEL[span.kind],
            spanLabel(span),
            span.note,
            `starts at ${formatMs(span.startMs)}`,
            `takes ${formatMs(span.durationMs)}`,
            span.status !== 'ok' ? `status ${span.status}` : null,
            phase === 'pending' ? 'not reached yet' : phase === 'running' ? 'running' : null,
          ]
            .filter(Boolean)
            .join(', ');

          return (
            <li key={span.id}>
              <button
                type="button"
                onClick={() => onSelect(span.id)}
                aria-pressed={selected}
                aria-label={descr}
                className={`group grid w-full grid-cols-1 gap-1.5 px-3 py-2 text-left transition-colors sm:grid-cols-[15rem_1fr] xl:grid-cols-[18rem_1fr] sm:items-center sm:gap-3 ${
                  selected ? 'bg-indigo-500/20' : 'hover:bg-indigo-500/10'
                } ${phase === 'pending' ? 'opacity-50' : ''}`}
              >
                <span className="flex min-w-0 items-center gap-2" style={{ paddingLeft: `${Math.min(depth, 4) * 14}px` }}>
                  {depth > 0 && <span aria-hidden="true" className="h-4 w-2 shrink-0 border-b border-l border-indigo-400/30" />}
                  <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${style.dot}`} />
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate font-mono text-[13px] text-indigo-50">{span.name}</span>
                      {badge && (
                        <span className={`shrink-0 rounded px-1.5 py-px text-[10px] font-semibold ring-1 ${badge.className}`}>
                          {badge.label}
                        </span>
                      )}
                    </span>
                    {(span.note || retryOf || span.server) && (
                      <span className="block truncate text-[11px] text-indigo-200/60">
                        {[span.server && `${span.server}`, retryOf && `↻ retry of ${retryOf.id}`, span.note]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    )}
                  </span>
                </span>

                <span className="relative block h-6 rounded bg-indigo-900/30" aria-hidden="true">
                  {/* Planned extent (ghost) */}
                  <span
                    className="absolute top-1 bottom-1 rounded border border-dashed border-indigo-300/25"
                    style={{ left: pct(span.startMs), width: `max(4px, ${pct(span.durationMs)})` }}
                  />
                  {/* Revealed extent */}
                  {shownFraction > 0 && (
                    <span
                      className={`absolute top-1 bottom-1 rounded ${statusClass} ${
                        phase === 'running' ? 'running-pulse' : ''
                      } ${selected ? `ring-2 ${style.ring} ring-offset-1 ring-offset-indigo-950` : ''}`}
                      style={{
                        left: pct(span.startMs),
                        width: `max(4px, ${pct(span.durationMs * shownFraction)})`,
                      }}
                    />
                  )}
                  <span
                    className="absolute top-0 bottom-0 flex items-center whitespace-nowrap pl-1.5 font-mono text-[10px] text-indigo-100/80"
                    style={
                      spanEnd(span) <= duration * 0.78
                        ? { left: pct(spanEnd(span)) }
                        : span.startMs >= duration * 0.2
                          ? { right: `calc(100% - ${pct(span.startMs)})`, paddingRight: '6px', paddingLeft: 0 }
                          : { left: pct(span.startMs), paddingLeft: '8px', color: '#1e1b4b', fontWeight: 600 }
                    }
                  >
                    {formatMs(span.durationMs)}
                  </span>
                  {/* Playhead */}
                  <span className="absolute top-[-6px] bottom-[-6px] w-px bg-pink-300/80" style={{ left: playheadLeft }} />
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
