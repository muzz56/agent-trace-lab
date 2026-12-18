import type { Trace } from '../trace/schema';
import { formatInt, formatUsd, totalsAt } from '../trace/metrics';

interface Props {
  trace: Trace;
  time: number;
}

/** Run totals up to the playhead as a hairline grid. Phones only; wide screens show them in the status bar. */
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
    <dl aria-label="Run totals at the playhead" className="grid grid-cols-4 border-t border-l border-line">
      {items.map((it) => (
        <div key={it.label} className="min-w-0 border-r border-b border-line px-2 py-1.5">
          <dt className="truncate text-2xs text-fg-3">{it.label}</dt>
          <dd className={`truncate text-sm font-medium ${it.tone ?? 'text-fg'}`}>{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}
