import type { Trace } from '../trace/schema';
import { formatInt, formatUsd, totalsAt } from '../trace/metrics';

interface Props {
  trace: Trace;
  time: number;
}

/** One dense strip of run totals, counted up to the playhead. */
export function Counters({ trace, time }: Props) {
  const t = totalsAt(trace, time);
  const all = totalsAt(trace);
  const items: { label: string; value: string; total?: string; tone?: string }[] = [
    { label: 'Tokens in', value: formatInt(t.inputTokens), total: formatInt(all.inputTokens) },
    { label: 'Tokens out', value: formatInt(t.outputTokens), total: formatInt(all.outputTokens) },
    { label: 'Cost', value: formatUsd(t.costUsd), total: formatUsd(all.costUsd) },
    { label: 'Turns', value: String(t.modelCalls), total: String(all.modelCalls) },
    { label: 'Tool calls', value: String(t.toolCalls), total: String(all.toolCalls) },
    { label: 'Retries', value: String(t.retries), tone: t.retries ? 'text-warn' : undefined },
    { label: 'Errors', value: String(t.errors), tone: t.errors ? 'text-danger' : undefined },
    { label: 'Guardrails', value: String(t.blocked), tone: t.blocked ? 'text-warn' : undefined },
  ];
  return (
    <dl
      aria-label="Run totals at the playhead"
      className="grid grid-cols-4 gap-1.5 sm:grid-cols-8 sm:gap-2"
    >
      {items.map((it) => (
        <div key={it.label} className="card min-w-0 px-2.5 py-2 sm:px-3" title={it.total ? `${it.label}: ${it.value} of ${it.total}` : undefined}>
          <dt className="truncate text-2xs text-fg-3">{it.label}</dt>
          <dd className={`mt-0.5 truncate font-mono text-[15px] leading-5 font-medium tracking-[-0.01em] tabular-nums ${it.tone ?? 'text-fg'}`}>
            {it.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
