import type { Span, Trace } from './schema';
import { spanCost, spanEnd, totalsAt, traceDuration, type Totals } from './metrics';

export type DiffKind = 'same' | 'changed' | 'added' | 'removed';

export interface DiffRow {
  kind: DiffKind;
  a?: Span;
  b?: Span;
  /** What changed between a and b, in plain words. */
  changes: string[];
}

export interface TraceDiff {
  rows: DiffRow[];
  totalsA: Totals;
  totalsB: Totals;
  durationA: number;
  durationB: number;
}

const signature = (s: Span) => `${s.kind}:${s.name}`;

const ordered = (t: Trace) =>
  [...t.spans].sort(
    (x, y) =>
      x.startMs - y.startMs || Number(Boolean(x.parentId)) - Number(Boolean(y.parentId)) || spanEnd(x) - spanEnd(y),
  );

function describeChanges(a: Span, b: Span, ta: Trace, tb: Trace): string[] {
  const changes: string[] = [];
  if (a.status !== b.status) changes.push(`status ${a.status} → ${b.status}`);
  const dd = b.durationMs - a.durationMs;
  if (Math.abs(dd) >= Math.max(50, a.durationMs * 0.1)) {
    changes.push(`latency ${dd > 0 ? '+' : '−'}${Math.abs(Math.round(dd))} ms`);
  }
  const tokA = (a.tokens?.input ?? 0) + (a.tokens?.output ?? 0);
  const tokB = (b.tokens?.input ?? 0) + (b.tokens?.output ?? 0);
  if (tokA !== tokB) {
    const d = tokB - tokA;
    changes.push(`tokens ${d > 0 ? '+' : '−'}${Math.abs(d).toLocaleString('en-US')}`);
  }
  const ca = spanCost(a, ta);
  const cb = spanCost(b, tb);
  if (Math.abs(cb - ca) >= 0.00005 && tokA === tokB) {
    changes.push(`cost ${cb > ca ? '+' : '−'}$${Math.abs(cb - ca).toFixed(4)}`);
  }
  if (JSON.stringify(a.input ?? null) !== JSON.stringify(b.input ?? null)) changes.push('arguments differ');
  if (JSON.stringify(a.output ?? null) !== JSON.stringify(b.output ?? null)) changes.push('result differs');
  return changes;
}

/** Aligns two runs span-by-span (longest common subsequence on kind + name). */
export function diffTraces(ta: Trace, tb: Trace): TraceDiff {
  const A = ordered(ta);
  const B = ordered(tb);
  const n = A.length;
  const m = B.length;
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] =
        signature(A[i]) === signature(B[j]) ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const rows: DiffRow[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (signature(A[i]) === signature(B[j])) {
      const changes = describeChanges(A[i], B[j], ta, tb);
      rows.push({ kind: changes.length ? 'changed' : 'same', a: A[i], b: B[j], changes });
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      rows.push({ kind: 'removed', a: A[i], changes: [] });
      i++;
    } else {
      rows.push({ kind: 'added', b: B[j], changes: [] });
      j++;
    }
  }
  while (i < n) rows.push({ kind: 'removed', a: A[i++], changes: [] });
  while (j < m) rows.push({ kind: 'added', b: B[j++], changes: [] });

  return {
    rows,
    totalsA: totalsAt(ta),
    totalsB: totalsAt(tb),
    durationA: traceDuration(ta),
    durationB: traceDuration(tb),
  };
}
