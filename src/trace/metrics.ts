import type { Span, Trace } from './schema';

export interface Row {
  span: Span;
  depth: number;
  /** For each ancestor level, whether a vertical guide line continues below this row. */
  guides: boolean[];
  isLastChild: boolean;
}

export const spanEnd = (s: Span) => s.startMs + s.durationMs;

export function traceDuration(trace: Trace): number {
  return Math.max(1, ...trace.spans.map(spanEnd));
}

export function spanCost(span: Span, trace: Trace): number {
  if (typeof span.costUsd === 'number') return span.costUsd;
  if (!span.tokens || !trace.pricing) return 0;
  return (
    (span.tokens.input * trace.pricing.inputPerMTok + span.tokens.output * trace.pricing.outputPerMTok) / 1_000_000
  );
}

const byStart = (a: Span, b: Span) => a.startMs - b.startMs || spanEnd(a) - spanEnd(b);

/** Depth-first ordering of spans, children sorted by start time. */
export function buildRows(trace: Trace): Row[] {
  const ids = new Set(trace.spans.map((s) => s.id));
  const children = new Map<string | null, Span[]>();
  for (const s of trace.spans) {
    const key = s.parentId && ids.has(s.parentId) ? s.parentId : null;
    const list = children.get(key) ?? [];
    list.push(s);
    children.set(key, list);
  }
  for (const list of children.values()) list.sort(byStart);

  const rows: Row[] = [];
  const walk = (parent: string | null, depth: number, guides: boolean[]) => {
    const list = children.get(parent) ?? [];
    list.forEach((span, i) => {
      const isLastChild = i === list.length - 1;
      rows.push({ span, depth, guides, isLastChild });
      walk(span.id, depth + 1, [...guides, !isLastChild]);
    });
  };
  walk(null, 0, []);
  return rows;
}

/** Sorted unique instants where something starts or finishes: the stops used by "step". */
export function eventTimes(trace: Trace): number[] {
  const set = new Set<number>([0]);
  for (const s of trace.spans) {
    set.add(s.startMs);
    set.add(spanEnd(s));
  }
  return [...set].sort((a, b) => a - b);
}

export interface Totals {
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  modelCalls: number;
  toolCalls: number;
  errors: number;
  retries: number;
  blocked: number;
}

/** Totals for spans that have finished by time t (Infinity for the whole run). */
export function totalsAt(trace: Trace, t = Infinity): Totals {
  const totals: Totals = {
    inputTokens: 0,
    outputTokens: 0,
    costUsd: 0,
    modelCalls: 0,
    toolCalls: 0,
    errors: 0,
    retries: 0,
    blocked: 0,
  };
  for (const s of trace.spans) {
    if (s.startMs > t) continue;
    if (s.kind === 'tool') totals.toolCalls += 1;
    if (s.kind === 'model') totals.modelCalls += 1;
    if (s.retryOf || (s.attempt ?? 1) > 1) totals.retries += 1;
    if (spanEnd(s) > t) continue;
    totals.inputTokens += s.tokens?.input ?? 0;
    totals.outputTokens += s.tokens?.output ?? 0;
    totals.costUsd += spanCost(s, trace);
    if (s.status === 'error') totals.errors += 1;
    if (s.status === 'blocked') totals.blocked += 1;
  }
  return totals;
}

export type SpanPhase = 'pending' | 'running' | 'done';

export function phaseAt(span: Span, t: number): SpanPhase {
  if (t < span.startMs) return 'pending';
  if (t < spanEnd(span)) return 'running';
  return 'done';
}

export function formatMs(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(ms < 10_000 ? 2 : 1)} s`;
  const m = Math.floor(ms / 60_000);
  const s = Math.round((ms % 60_000) / 1000);
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export function formatUsd(v: number): string {
  if (v === 0) return '$0.0000';
  if (v < 0.01) return `$${v.toFixed(4)}`;
  return `$${v.toFixed(3)}`;
}

export const formatInt = (n: number) => n.toLocaleString('en-US');

/** Groups spans into columns of overlapping work, used by the flow graph. */
export function flowColumns(trace: Trace): Span[][] {
  const rootIds = new Set(trace.spans.filter((s) => !s.parentId).map((s) => s.id));
  const nodes = trace.spans.filter((s) => !(rootIds.has(s.id) && s.kind === 'agent')).sort(byStart);
  const source = nodes.length > 0 ? nodes : [...trace.spans].sort(byStart);
  const columns: Span[][] = [];
  let current: Span[] = [];
  let currentEnd = -Infinity;
  for (const s of source) {
    if (current.length > 0 && s.startMs >= currentEnd) {
      columns.push(current);
      current = [];
      currentEnd = -Infinity;
    }
    current.push(s);
    currentEnd = Math.max(currentEnd, spanEnd(s));
  }
  if (current.length) columns.push(current);
  return columns;
}

export function formatClock(ms: number, total: number): string {
  const digits = total >= 10_000 ? 2 : 1;
  return `${(ms / 1000).toFixed(3).padStart(digits + 4, '0')}s`;
}

export function relativeTime(iso: string | undefined, now = Date.now()): string | null {
  if (!iso) return null;
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return null;
  const s = Math.round((now - then) / 1000);
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  const abs = Math.abs(s);
  if (abs < 60) return rtf.format(-s, 'second');
  if (abs < 3600) return rtf.format(-Math.round(s / 60), 'minute');
  if (abs < 86_400) return rtf.format(-Math.round(s / 3600), 'hour');
  if (abs < 86_400 * 30) return rtf.format(-Math.round(s / 86_400), 'day');
  if (abs < 86_400 * 365) return rtf.format(-Math.round(s / (86_400 * 30)), 'month');
  return rtf.format(-Math.round(s / (86_400 * 365)), 'year');
}
