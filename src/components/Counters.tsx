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
    { label: 'Retries', value: String(t.retries), tone: t.retries ? 'text-cat-retry' : undefined },
    { label: 'Errors', value: String(t.errors), tone: t.errors ? 'text-danger' : undefined },
    { label: 'Guardrails', value: String(t.blocked), tone: t.blocked ? 'text-cat-guardrail' : undefined },
  ];
  return (
    <dl
      aria-label="Run totals at the playhead"
      className="grid grid-cols-4 border-y border-line sm:grid-cols-8 [&>div:nth-child(4n)]:border-r-0 sm:[&>div:nth-child(4n)]:border-r sm:[&>div:last-child]:border-r-0 [&>div:nth-child(-n+4)]:border-b sm:[&>div:nth-child(-n+4)]:border-b-0"
    >
      {items.map((it) => (
        <div key={it.label} className="min-w-0 border-r border-line px-3 py-2" title={it.total ? `${it.label}: ${it.value} of ${it.total}` : undefined}>
          <dt className="truncate text-2xs text-fg-3">{it.label}</dt>
          <dd className={`truncate font-mono text-[13px] font-medium tabular-nums ${it.tone ?? 'text-fg'}`}>
            {it.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
