import { useMemo, type ReactNode } from 'react';
import type { Span, Trace } from '../trace/schema';
import { diffTraces, type DiffKind } from '../trace/diff';
import { formatInt, formatMs, formatUsd } from '../trace/metrics';
import { KIND_STYLE, spanLabel } from './kinds';

interface Props {
  traces: Trace[];
  aId: string;
  bId: string;
  onChange: (aId: string, bId: string) => void;
}

const KIND_META: Record<DiffKind, { sign: string; label: string; cls: string }> = {
  same: { sign: '=', label: 'unchanged', cls: 'text-indigo-300/60' },
  changed: { sign: '~', label: 'changed', cls: 'text-sky-300' },
  added: { sign: '+', label: 'only in B', cls: 'text-emerald-300' },
  removed: { sign: '−', label: 'only in A', cls: 'text-red-300' },
};

function Delta({ a, b, format, lowerIsBetter = true }: { a: number; b: number; format: (n: number) => string; lowerIsBetter?: boolean }) {
  const d = b - a;
  if (Math.abs(d) < 1e-9) return <span className="text-indigo-300/60">no change</span>;
  const better = lowerIsBetter ? d < 0 : d > 0;
  const pct = a !== 0 ? ` (${d > 0 ? '+' : ''}${Math.round((d / a) * 100)}%)` : '';
  return (
    <span className={better ? 'text-emerald-300' : 'text-red-300'}>
      {d > 0 ? '+' : '−'}
      {format(Math.abs(d))}
      {pct}
    </span>
  );
}

function MiniBar({ span, max }: { span?: Span; max: number }) {
  if (!span) return <span className="block h-3 rounded bg-indigo-900/20" aria-hidden="true" />;
  const style = KIND_STYLE[span.kind];
  return (
    <span className="relative block h-3 rounded bg-indigo-900/30" aria-hidden="true">
      <span
        className={`absolute top-0 bottom-0 rounded ${
          span.status === 'error' ? 'bar-error' : span.status === 'blocked' ? 'bar-blocked' : style.bar
        }`}
        style={{ left: `${(span.startMs / max) * 100}%`, width: `max(3px, ${(span.durationMs / max) * 100}%)` }}
      />
    </span>
  );
}

const selectCls =
  'w-full rounded-lg border border-indigo-400/30 bg-indigo-950 px-3 py-2 text-sm text-indigo-50 focus-visible:outline-2';

export function DiffView({ traces, aId, bId, onChange }: Props) {
  const a = traces.find((t) => t.id === aId) ?? traces[0];
  const b = traces.find((t) => t.id === bId) ?? traces[1] ?? traces[0];
  const diff = useMemo(() => diffTraces(a, b), [a, b]);
  const max = Math.max(diff.durationA, diff.durationB);
  const sameTask = a.task === b.task;
  const counts = diff.rows.reduce<Record<DiffKind, number>>(
    (acc, r) => ({ ...acc, [r.kind]: acc[r.kind] + 1 }),
    { same: 0, changed: 0, added: 0, removed: 0 },
  );

  const metrics = [
    { label: 'Wall time', a: diff.durationA, b: diff.durationB, fmt: formatMs },
    {
      label: 'Tokens',
      a: diff.totalsA.inputTokens + diff.totalsA.outputTokens,
      b: diff.totalsB.inputTokens + diff.totalsB.outputTokens,
      fmt: formatInt,
    },
    { label: 'Cost', a: diff.totalsA.costUsd, b: diff.totalsB.costUsd, fmt: formatUsd },
    { label: 'Tool calls', a: diff.totalsA.toolCalls, b: diff.totalsB.toolCalls, fmt: String },
    { label: 'Errors', a: diff.totalsA.errors, b: diff.totalsB.errors, fmt: String },
    { label: 'Retries', a: diff.totalsA.retries, b: diff.totalsB.retries, fmt: String },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-red-300">Run A (baseline)</span>
          <select className={selectCls} value={a.id} onChange={(e) => onChange(e.target.value, b.id)}>
            {traces.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-emerald-300">Run B (candidate)</span>
          <select className={selectCls} value={b.id} onChange={(e) => onChange(a.id, e.target.value)}>
            {traces.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </label>
      </div>

      {!sameTask && (
        <p role="status" className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
          These runs are for different tasks (<code className="font-mono">{a.task}</code> and{' '}
          <code className="font-mono">{b.task}</code>), so the span alignment is only a rough guide. Pick two runs with the
          same <code className="font-mono">task</code> for a meaningful diff.
        </p>
      )}

      <dl className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
        {metrics.map((m) => (
          <div key={m.label} className="rounded-lg border border-indigo-500/15 bg-indigo-950/40 px-3 py-2">
            <dt className="text-[11px] uppercase tracking-wide text-indigo-200/60">{m.label}</dt>
            <dd className="font-mono text-sm tabular-nums text-indigo-50">
              {m.fmt(m.a)} → {m.fmt(m.b)}
            </dd>
            <dd className="font-mono text-xs tabular-nums">
              <Delta a={m.a} b={m.b} format={m.fmt} />
            </dd>
          </div>
        ))}
      </dl>

      <p className="text-sm text-indigo-200/80">
        Spans are aligned by kind and name in time order.{' '}
        <span className="text-sky-300">{counts.changed} changed</span>,{' '}
        <span className="text-emerald-300">{counts.added} only in B</span>,{' '}
        <span className="text-red-300">{counts.removed} only in A</span>, {counts.same} unchanged.
      </p>

      <div className="overflow-hidden rounded-xl border border-indigo-500/20 bg-indigo-950/30">
        <div className="hidden grid-cols-[1.5rem_minmax(10rem,16rem)_1fr_1fr_minmax(8rem,14rem)] gap-3 border-b border-indigo-500/15 px-3 py-2 text-xs font-medium text-indigo-200/70 lg:grid">
          <span aria-hidden="true" />
          <span>Span</span>
          <span className="text-red-300/80">Run A timing</span>
          <span className="text-emerald-300/80">Run B timing</span>
          <span>What changed</span>
        </div>
        <ul className="divide-y divide-indigo-500/10">
          {diff.rows.map((row, i) => {
            const span = row.b ?? row.a!;
            const meta = KIND_META[row.kind];
            return (
              <li
                key={i}
                className={`grid grid-cols-[1.5rem_1fr] gap-x-3 gap-y-1.5 px-3 py-2 lg:grid-cols-[1.5rem_minmax(10rem,16rem)_1fr_1fr_minmax(8rem,14rem)] lg:items-center ${
                  row.kind === 'added' ? 'bg-emerald-500/5' : row.kind === 'removed' ? 'bg-red-500/5' : ''
                }`}
              >
                <span className={`font-mono text-sm font-bold ${meta.cls}`} aria-label={meta.label} title={meta.label}>
                  {meta.sign}
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-2">
                    <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${KIND_STYLE[span.kind].dot}`} />
                    <span className="truncate font-mono text-[13px] text-indigo-50">{spanLabel(span)}</span>
                  </span>
                  {span.note && <span className="block truncate pl-4 text-[11px] text-indigo-200/60">{span.note}</span>}
                </span>
                <span className="col-start-2 flex items-center gap-2 lg:col-start-auto">
                  <span className="w-5 shrink-0 text-[10px] font-semibold text-red-300/80 lg:hidden">A</span>
                  <span className="min-w-0 flex-1">
                    <MiniBar span={row.a} max={max} />
                  </span>
                  <span className="w-16 shrink-0 text-right font-mono text-[11px] text-indigo-200/70">
                    {row.a ? formatMs(row.a.durationMs) : '—'}
                  </span>
                </span>
                <span className="col-start-2 flex items-center gap-2 lg:col-start-auto">
                  <span className="w-5 shrink-0 text-[10px] font-semibold text-emerald-300/80 lg:hidden">B</span>
                  <span className="min-w-0 flex-1">
                    <MiniBar span={row.b} max={max} />
                  </span>
                  <span className="w-16 shrink-0 text-right font-mono text-[11px] text-indigo-200/70">
                    {row.b ? formatMs(row.b.durationMs) : '—'}
                  </span>
                </span>
                <span className="col-start-2 flex flex-wrap gap-1 lg:col-start-auto">
                  {row.kind === 'added' && <Chip cls="text-emerald-200 ring-emerald-500/40">new in B</Chip>}
                  {row.kind === 'removed' && <Chip cls="text-red-200 ring-red-500/40">gone in B</Chip>}
                  {row.changes.map((c) => (
                    <Chip key={c} cls="text-sky-200 ring-sky-500/40">
                      {c}
                    </Chip>
                  ))}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function Chip({ children, cls }: { children: ReactNode; cls: string }) {
  return <span className={`rounded px-1.5 py-px font-mono text-[11px] ring-1 ${cls}`}>{children}</span>;
}
