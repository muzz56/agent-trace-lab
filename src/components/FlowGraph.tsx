import { useMemo, type KeyboardEvent } from 'react';
import type { Span, Trace } from '../trace/schema';
import { flowColumns, formatMs, phaseAt } from '../trace/metrics';
import { CAT_VAR, KIND_LABEL, categoryOf } from './kinds';

interface Props {
  trace: Trace;
  time: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

const NODE_W = 172;
const NODE_H = 44;
const COL_GAP = 52;
const ROW_GAP = 14;
const PAD = 16;

interface Placed {
  span: Span;
  x: number;
  y: number;
  col: number;
}

export function FlowGraph({ trace, time, selectedId, onSelect }: Props) {
  const { placed, edges, width, height } = useMemo(() => {
    const columns = flowColumns(trace);
    const tallest = Math.max(1, ...columns.map((c) => c.length));
    const innerH = tallest * NODE_H + (tallest - 1) * ROW_GAP;
    const placed: Placed[] = [];
    columns.forEach((col, ci) => {
      const colH = col.length * NODE_H + (col.length - 1) * ROW_GAP;
      const top = PAD + (innerH - colH) / 2;
      col.forEach((span, ri) => {
        placed.push({ span, col: ci, x: PAD + ci * (NODE_W + COL_GAP), y: top + ri * (NODE_H + ROW_GAP) });
      });
    });
    const edges: { from: Placed; to: Placed }[] = [];
    for (let ci = 0; ci < columns.length - 1; ci++) {
      const left = placed.filter((p) => p.col === ci);
      const right = placed.filter((p) => p.col === ci + 1);
      if (left.length === 1 || right.length === 1) {
        for (const a of left) for (const b of right) edges.push({ from: a, to: b });
      } else {
        const n = Math.max(left.length, right.length);
        for (let i = 0; i < n; i++) {
          edges.push({ from: left[Math.min(i, left.length - 1)], to: right[Math.min(i, right.length - 1)] });
        }
      }
    }
    return {
      placed,
      edges,
      width: PAD * 2 + columns.length * NODE_W + Math.max(0, columns.length - 1) * COL_GAP,
      height: PAD * 2 + innerH,
    };
  }, [trace]);

  const onKey = (e: KeyboardEvent<SVGGElement>, id: string) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(id);
    }
  };

  return (
    <div className="scroll-thin overflow-x-auto">
      <svg
        style={{ minWidth: '100%' }}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="group"
        aria-label={`Flow graph of ${trace.title}. Columns run left to right in time; stacked nodes ran in parallel.`}
        className="block"
      >
        <defs>
          <marker id="arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" fill="var(--fg-3)" />
          </marker>
        </defs>
        {edges.map(({ from, to }, i) => {
          const reached = time >= to.span.startMs;
          const x1 = from.x + NODE_W;
          const y1 = from.y + NODE_H / 2;
          const x2 = to.x - 2;
          const y2 = to.y + NODE_H / 2;
          const mx = (x1 + x2) / 2;
          return (
            <path
              key={i}
              d={`M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`}
              fill="none"
              stroke={reached ? 'var(--fg-3)' : 'var(--line-strong)'}
              strokeWidth={reached ? 1.6 : 1}
              strokeDasharray={reached ? undefined : '4 4'}
              markerEnd="url(#arrow)"
              opacity={reached ? 0.9 : 0.5}
            />
          );
        })}
        {placed.map(({ span, x, y }) => {
          const phase = phaseAt(span, time);
          const color = CAT_VAR[categoryOf(span)];
          const selected = span.id === selectedId;
          const progress =
            phase === 'pending' ? 0 : phase === 'done' ? 1 : (time - span.startMs) / Math.max(1, span.durationMs);
          const label = span.name.length > 21 ? `${span.name.slice(0, 20)}…` : span.name;
          const sub = `${KIND_LABEL[span.kind]} · ${formatMs(span.durationMs)}${
            span.status === 'error' ? ' · error' : span.status === 'blocked' ? ' · blocked' : ''
          }${(span.attempt ?? 1) > 1 ? ` · try ${span.attempt}` : ''}`;
          return (
            <g
              key={span.id}
              transform={`translate(${x},${y})`}
              role="button"
              tabIndex={0}
              aria-pressed={selected}
              aria-label={`${label} ${sub}${label !== span.name ? `, full name ${span.name}` : ''}${span.note ? `, ${span.note}` : ''}`}
              onClick={() => onSelect(span.id)}
              onKeyDown={(e) => onKey(e, span.id)}
              className="cursor-pointer outline-none [&:focus-visible>rect.frame]:stroke-[var(--brand-line)] [&:focus-visible>rect.frame]:[stroke-width:2.5]"
              opacity={phase === 'pending' ? 0.45 : 1}
            >
              <rect
                className="frame"
                width={NODE_W}
                height={NODE_H}
                rx={2}
                fill={selected ? 'var(--selected)' : 'var(--surface-2)'}
                stroke={selected ? 'var(--brand-line)' : 'var(--line-strong)'}
                strokeWidth={selected ? 1.5 : 1}
                strokeDasharray={phase === 'pending' ? '5 4' : undefined}
              />
              <rect x={0.5} y={0.5} width={3} height={NODE_H - 1} fill={color} />
              <rect x={3.5} y={NODE_H - 2.5} width={(NODE_W - 4) * progress} height={2} fill={color} opacity={0.85} />
              <text>
                <tspan x={12} y={19} fill="var(--fg)" fontSize={11.5} fontFamily="var(--font-mono)">
                  {label}
                </tspan>{' '}
                <tspan x={12} y={34} fill="var(--fg-3)" fontSize={10} fontFamily="var(--font-mono)">
                  {sub}
                </tspan>
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
