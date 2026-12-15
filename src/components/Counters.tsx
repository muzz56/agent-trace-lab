import type { Trace } from '../trace/schema';
import { formatInt, formatUsd, totalsAt } from '../trace/metrics';

interface Props {
  trace: Trace;
  time: number;
}

export function Counters({ trace, time }: Props) {
  const t = totalsAt(trace, time);
  const all = totalsAt(trace);
  const items: { label: string; short: string; value: string; of?: string; tone?: string }[] = [
    { label: 'Tokens in', short: 'Tok in', value: formatInt(t.inputTokens), of: formatInt(all.inputTokens) },
    { label: 'Tokens out', short: 'Tok out', value: formatInt(t.outputTokens), of: formatInt(all.outputTokens) },
    { label: 'Cost', short: 'Cost', value: formatUsd(t.costUsd), of: formatUsd(all.costUsd) },
    { label: 'Model turns', short: 'Turns', value: String(t.modelCalls), of: String(all.modelCalls) },
    { label: 'Tool calls', short: 'Tools', value: String(t.toolCalls), of: String(all.toolCalls) },
    { label: 'Retries', short: 'Retries', value: String(t.retries), tone: t.retries ? 'text-sky-300' : undefined },
    { label: 'Errors', short: 'Errors', value: String(t.errors), tone: t.errors ? 'text-red-300' : undefined },
    { label: 'Guardrails', short: 'Guards', value: String(t.blocked), tone: t.blocked ? 'text-amber-300' : undefined },
  ];
  return (
    <dl className="grid grid-cols-4 gap-1.5 sm:gap-2" aria-label="Run totals at the playhead">
      {items.map((it) => (
        <div key={it.label} className="min-w-0 rounded-lg border border-indigo-500/15 bg-indigo-950/40 px-2 py-1.5 sm:px-3 sm:py-2">
          <dt className="truncate text-[10px] uppercase tracking-wide text-indigo-200/60 sm:text-[11px]">
            <span className="sm:hidden" aria-hidden="true">{it.short}</span>
            <span className="sr-only sm:not-sr-only">{it.label}</span>
          </dt>
          <dd className={`truncate font-mono text-[13px] tabular-nums sm:text-sm ${it.tone ?? 'text-indigo-50'}`}>
            {it.value}
            {it.of && <span className="hidden text-indigo-300/50 sm:inline"> / {it.of}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
