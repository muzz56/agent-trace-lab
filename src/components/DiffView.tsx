import { useMemo, type ReactNode } from 'react';
import { ArrowRight, Info } from 'lucide-react';
import type { Span, Trace } from '../trace/schema';
import { diffTraces, type DiffKind } from '../trace/diff';
import { formatInt, formatMs, formatUsd } from '../trace/metrics';
import { CAT_BG, CAT_ICON, CAT_TEXT, categoryOf } from './kinds';

interface Props {
  traces: Trace[];
  aId: string;
  bId: string;
  onChange: (aId: string, bId: string) => void;
  onOpen: (traceId: string, spanId: string) => void;
}

const MARK: Record<DiffKind, { sign: string; label: string; cls: string; row: string }> = {
  same: { sign: '', label: 'unchanged', cls: 'text-fg-3', row: '' },
  changed: { sign: '~', label: 'changed', cls: 'text-info', row: '' },
  added: { sign: '+', label: 'only in B', cls: 'text-ok', row: 'bg-ok/[0.06]' },
  removed: { sign: '−', label: 'only in A', cls: 'text-danger', row: 'bg-danger/[0.06]' },
};

function Delta({ a, b, format }: { a: number; b: number; format: (n: number) => string }) {
  const d = b - a;
  if (Math.abs(d) < 1e-9) return <span className="text-fg-3">no change</span>;
  const better = d < 0;
  const pct = a !== 0 ? ` ${d > 0 ? '+' : '−'}${Math.abs(Math.round((d / a) * 100))}%` : '';
  return (
    <span className={better ? 'text-ok' : 'text-danger'}>
      {d > 0 ? '+' : '−'}
      {format(Math.abs(d))}
      <span className="opacity-80">{pct}</span>
    </span>
  );
}

function MiniBar({ span, max }: { span?: Span; max: number }) {
  if (!span) return <span className="block h-2.5 border-b border-dashed border-line-strong" aria-hidden="true" />;
  const cat = categoryOf(span);
  return (
    <span className="relative block h-2.5" aria-hidden="true">
      <span className="absolute inset-x-0 top-1/2 h-px bg-line" />
      <span
        className={`absolute inset-y-0 rounded-[2px] ${CAT_BG[cat]} ${span.status !== 'ok' ? 'hatch' : ''} ${
          span.kind === 'agent' ? 'opacity-45' : ''
        }`}
        style={{ left: `${(span.startMs / max) * 100}%`, width: `max(3px, ${(span.durationMs / max) * 100}%)` }}
      />
    </span>
  );
}

const selectCls =
  'h-11 w-full rounded-md border border-line-strong bg-surface px-2.5 text-sm text-fg hover:border-fg-3 sm:h-9';

function RunPicker({ label, tone, value, traces, onChange }: { label: string; tone: string; value: string; traces: Trace[]; onChange: (v: string) => void }) {
  return (
    <label className="block min-w-0 flex-1">
      <span className={`mb-1 flex items-center gap-1.5 text-xs font-medium ${tone}`}>{label}</span>
      <select className={selectCls} value={value} onChange={(e) => onChange(e.target.value)}>
        {traces.map((t) => (
          <option key={t.id} value={t.id}>
            {t.title}
          </option>
        ))}
      </select>
    </label>
  );
}

export function DiffView({ traces, aId, bId, onChange, onOpen }: Props) {
  const a = traces.find((t) => t.id === aId) ?? traces[0];
  const b = traces.find((t) => t.id === bId) ?? traces[1] ?? traces[0];
  const diff = useMemo(() => diffTraces(a, b), [a, b]);
  const max = Math.max(diff.durationA, diff.durationB);
  const counts = diff.rows.reduce<Record<DiffKind, number>>(
    (acc, r) => ({ ...acc, [r.kind]: acc[r.kind] + 1 }),
    { same: 0, changed: 0, added: 0, removed: 0 },
  );

  const metrics: { label: string; a: number; b: number; fmt: (n: number) => string }[] = [
    { label: 'Wall time', a: diff.durationA, b: diff.durationB, fmt: formatMs },
    {
      label: 'Tokens',
      a: diff.totalsA.inputTokens + diff.totalsA.outputTokens,
      b: diff.totalsB.inputTokens + diff.totalsB.outputTokens,
      fmt: formatInt,
    },
    { label: 'Cost', a: diff.totalsA.costUsd, b: diff.totalsB.costUsd, fmt: formatUsd },
    { label: 'Tool calls', a: diff.totalsA.toolCalls, b: diff.totalsB.toolCalls, fmt: String },
    { label: 'Retries', a: diff.totalsA.retries, b: diff.totalsB.retries, fmt: String },
    { label: 'Errors', a: diff.totalsA.errors, b: diff.totalsB.errors, fmt: String },
  ];

  return (
    <div className="mx-auto w-full max-w-[1280px]">
      <header className="px-4 pt-5 pb-4 sm:px-6">
        <h1 className="text-xl font-semibold tracking-[-0.02em]">Compare runs</h1>
        <p className="mt-1 max-w-[68ch] text-sm text-fg-2">
          Spans are lined up by kind and name in time order, so you can see what a change did to latency, tokens and
          retries. The default pair is the travel booking before and after adding a fare cache and parallel search.
        </p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <RunPicker label="A · baseline" tone="text-fg-2" value={a.id} traces={traces} onChange={(v) => onChange(v, b.id)} />
          <ArrowRight size={16} className="mb-2.5 hidden shrink-0 text-fg-3 sm:block" aria-hidden="true" />
          <RunPicker label="B · candidate" tone="text-fg-2" value={b.id} traces={traces} onChange={(v) => onChange(a.id, v)} />
        </div>
        {a.task !== b.task && (
          <p role="status" className="mt-3 flex gap-2 rounded-md border border-warn/35 bg-warn-soft px-3 py-2 text-sm text-fg">
            <Info size={16} className="mt-0.5 shrink-0 text-warn" aria-hidden="true" />
            <span>
              These runs are for different tasks (<code className="font-mono text-[12.5px]">{a.task}</code> and{' '}
              <code className="font-mono text-[12.5px]">{b.task}</code>), so the alignment is only a rough guide.
            </span>
          </p>
        )}
      </header>

      <dl className="grid grid-cols-2 border-y border-line sm:grid-cols-3 lg:grid-cols-6">
        {metrics.map((m) => (
          <div key={m.label} className="border-r border-b border-line px-4 py-2.5 lg:border-b-0 [&:nth-child(2n)]:border-r-0 sm:[&:nth-child(2n)]:border-r sm:[&:nth-child(3n)]:border-r-0 lg:[&:nth-child(3n)]:border-r lg:last:border-r-0">
            <dt className="text-2xs text-fg-3">{m.label}</dt>
            <dd className="font-mono text-[13px] text-fg tabular-nums">
              {m.fmt(m.a)} <span className="text-fg-3">→</span> {m.fmt(m.b)}
            </dd>
            <dd className="font-mono text-xs tabular-nums">
              <Delta a={m.a} b={m.b} format={m.fmt} />
            </dd>
          </div>
        ))}
      </dl>

      <p className="flex flex-wrap gap-x-4 gap-y-1 px-4 py-2.5 text-xs text-fg-2 sm:px-6">
        <span>
          <span className="font-mono text-info">~</span> {counts.changed} changed
        </span>
        <span>
          <span className="font-mono text-ok">+</span> {counts.added} only in B
        </span>
        <span>
          <span className="font-mono text-danger">−</span> {counts.removed} only in A
        </span>
        <span className="text-fg-3">{counts.same} unchanged</span>
      </p>

      <div className="border-t border-line">
        <div className="hidden h-8 items-center gap-3 border-b border-line px-6 text-2xs font-medium text-fg-3 lg:grid lg:grid-cols-[16px_minmax(200px,260px)_1fr_64px_1fr_64px_minmax(140px,220px)]">
          <span aria-hidden="true" />
          <span>Span</span>
          <span>A timing</span>
          <span />
          <span>B timing</span>
          <span />
          <span>Change</span>
        </div>
        <ul>
          {diff.rows.map((row, i) => {
            const span = row.b ?? row.a!;
            const cat = categoryOf(span);
            const Icon = CAT_ICON[cat];
            const mark = MARK[row.kind];
            const traceId = row.b ? b.id : a.id;
            return (
              <li
                key={i}
                className={`grid grid-cols-[16px_1fr] gap-x-3 gap-y-1 border-b border-line/70 px-4 py-2 sm:px-6 lg:grid-cols-[16px_minmax(200px,260px)_1fr_64px_1fr_64px_minmax(140px,220px)] lg:items-center lg:py-1.5 ${mark.row}`}
              >
                <span className={`font-mono text-sm font-semibold ${mark.cls}`} title={mark.label}>
                  {mark.sign}
                  <span className="sr-only">{mark.label}</span>
                </span>
                <button
                  type="button"
                  onClick={() => onOpen(traceId, span.id)}
                  className="flex min-w-0 items-center gap-1.5 rounded text-left hover:underline"
                  title="Open this span in the timeline"
                >
                  <Icon size={13} className={`shrink-0 ${CAT_TEXT[cat]}`} aria-hidden="true" />
                  <span className="truncate font-mono text-[12.5px] text-fg">{span.name}</span>
                  {span.note && <span className="hidden truncate text-2xs text-fg-3 xl:inline">{span.note}</span>}
                </button>
                <TimingCell label="A" span={row.a} max={max} />
                <TimingCell label="B" span={row.b} max={max} />
                <span className="col-start-2 flex flex-wrap gap-1 lg:col-start-auto">
                  {row.kind === 'added' && <Chip tone="text-ok">new in B</Chip>}
                  {row.kind === 'removed' && <Chip tone="text-danger">gone in B</Chip>}
                  {row.changes.map((c) => (
                    <Chip key={c} tone="text-fg-2">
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

function TimingCell({ label, span, max }: { label: string; span?: Span; max: number }) {
  return (
    <>
      <span className="col-start-2 flex items-center gap-2 lg:col-start-auto">
        <span className="w-3 shrink-0 font-mono text-2xs text-fg-3 lg:hidden">{label}</span>
        <span className="min-w-0 flex-1">
          <MiniBar span={span} max={max} />
        </span>
        <span className="w-16 shrink-0 text-right font-mono text-2xs text-fg-2 tabular-nums lg:hidden">
          {span ? formatMs(span.durationMs) : '—'}
        </span>
      </span>
      <span className="hidden text-right font-mono text-2xs text-fg-2 tabular-nums lg:block">
        {span ? formatMs(span.durationMs) : '—'}
      </span>
    </>
  );
}

function Chip({ children, tone }: { children: ReactNode; tone: string }) {
  return (
    <span className={`rounded-[3px] bg-surface-3 px-1.5 font-mono text-[11px] leading-[18px] ${tone}`}>{children}</span>
  );
}
