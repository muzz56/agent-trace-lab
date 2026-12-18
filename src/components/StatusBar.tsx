import { CircleX, RotateCw, ShieldAlert } from 'lucide-react';
import type { Trace } from '../trace/schema';
import { formatClock, formatInt, formatUsd, totalsAt } from '../trace/metrics';
import { Kbd, MOD } from './Kbd';

interface Props {
  /** null off the trace view: the bar then shows only the notice and the hints. */
  run: { trace: Trace; time: number; duration: number; playing: boolean; speed: number } | null;
  onShortcuts: () => void;
  onPalette: () => void;
}

const NOTICE = 'Recorded demo traces · no live model calls';

function Notice() {
  return (
    <span className="flex min-w-0 items-center gap-1.5 truncate">
      <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 bg-warn" />
      <span className="truncate">{NOTICE}</span>
    </span>
  );
}

/** Bottom status bar: playback state and run totals up to the playhead, plus keyboard hints. */
export function StatusBar({ run, onShortcuts, onPalette }: Props) {
  const t = run ? totalsAt(run.trace, run.time) : null;
  const all = run ? totalsAt(run.trace) : null;
  const stats =
    t && all
      ? [
          { k: 'in', v: formatInt(t.inputTokens), of: formatInt(all.inputTokens), label: 'Tokens in' },
          { k: 'out', v: formatInt(t.outputTokens), of: formatInt(all.outputTokens), label: 'Tokens out' },
          { k: 'cost', v: formatUsd(t.costUsd), of: formatUsd(all.costUsd), label: 'Cost' },
          { k: 'turns', v: String(t.modelCalls), of: String(all.modelCalls), label: 'Turns' },
          { k: 'tools', v: String(t.toolCalls), of: String(all.toolCalls), label: 'Tool calls' },
          { k: 'retries', v: String(t.retries), tone: t.retries ? 'text-warn' : '', label: 'Retries' },
          { k: 'errors', v: String(t.errors), tone: t.errors ? 'text-danger' : '', label: 'Errors' },
          { k: 'guards', v: String(t.blocked), tone: t.blocked ? 'text-warn' : '', label: 'Guardrails' },
        ]
      : [];

  return (
    <footer
      aria-label="Status bar"
      className="flex h-7 shrink-0 items-center gap-3 overflow-hidden border-t border-line bg-surface-2 px-2.5 text-2xs whitespace-nowrap text-fg-2 lg:h-6"
    >
      {run && t ? (
        <>
          <span className="flex shrink-0 items-center gap-1.5">
            <span aria-hidden="true" className={`h-1.5 w-1.5 ${run.playing ? 'bg-brand-line' : 'border border-fg-3'}`} />
            <span className="hidden lg:inline">{run.playing ? `playing ${run.speed}×` : 'paused'}</span>
            <span className="text-fg">{formatClock(run.time, run.duration)}</span>
            <span className="hidden text-fg-3 sm:inline">/ {formatClock(run.duration, run.duration)}</span>
          </span>
          {/* Phones: the headline numbers only; the full set is in the timeline */}
          <span className="flex min-w-0 items-center gap-3 lg:hidden">
            <span>
              <span className="text-fg-3">tok </span>
              {formatInt(t.inputTokens + t.outputTokens)}
            </span>
            <span>{formatUsd(t.costUsd)}</span>
            {t.errors > 0 && (
              <span className="flex items-center gap-0.5 text-danger" title={`${t.errors} errors`}>
                <CircleX size={11} aria-hidden="true" />
                {t.errors}
              </span>
            )}
            {t.retries > 0 && (
              <span className="flex items-center gap-0.5 text-warn" title={`${t.retries} retries`}>
                <RotateCw size={11} aria-hidden="true" />
                {t.retries}
              </span>
            )}
            {t.blocked > 0 && (
              <span className="flex items-center gap-0.5 text-warn" title={`${t.blocked} guardrail stops`}>
                <ShieldAlert size={11} aria-hidden="true" />
                {t.blocked}
              </span>
            )}
          </span>
          <dl aria-label="Run totals at the playhead" className="hidden min-w-0 items-center gap-3 overflow-hidden lg:flex">
            {stats.map((s) => (
              <div key={s.k} className="flex gap-1" title={s.of ? `${s.label}: ${s.v} of ${s.of}` : s.label}>
                <dt className="text-fg-3">{s.k}</dt>
                <dd className={s.tone || 'text-fg'}>{s.v}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <Notice />
      )}
      <span className="flex-1" />
      <button
        type="button"
        onClick={onShortcuts}
        className="hidden h-6 shrink-0 items-center gap-1.5 px-1 text-fg-3 hover:text-fg lg:flex"
      >
        <Kbd>?</Kbd> shortcuts
      </button>
      <button
        type="button"
        onClick={onPalette}
        className="hidden h-6 shrink-0 items-center gap-1 px-1 text-fg-3 hover:text-fg lg:flex"
      >
        <Kbd>{MOD}</Kbd>
        <Kbd>K</Kbd> search
      </button>
    </footer>
  );
}
