import { useMemo, type KeyboardEvent } from 'react';
import type { Span, Trace } from '../trace/schema';
import { flowColumns, formatMs, phaseAt } from '../trace/metrics';
import { KIND_HEX, KIND_LABEL } from './kinds';

interface Props {
  trace: Trace;
  time: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
  reducedMotion: boolean;
}

const NODE_W = 168;
const NODE_H = 50;
const COL_GAP = 52;
const ROW_GAP = 14;
const PAD = 16;

interface Placed {
  span: Span;
  x: number;
  y: number;
  col: number;
}

export function FlowGraph({ trace, time, selectedId, onSelect, reducedMotion }: Props) {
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
    <div className="overflow-x-auto rounded-xl border border-indigo-500/20 bg-indigo-950/30">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="group"
        aria-label={`Flow graph of ${trace.title}. Columns run left to right in time; stacked nodes ran in parallel.`}
        className="block"
      >
        <defs>
          <marker id="arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" fill="#818cf8" />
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
              stroke={reached ? '#818cf8' : '#3730a3'}
              strokeWidth={reached ? 1.6 : 1}
              strokeDasharray={reached ? undefined : '4 4'}
              markerEnd="url(#arrow)"
              opacity={reached ? 0.9 : 0.5}
            />
          );
        })}
        {placed.map(({ span, x, y }) => {
          const phase = phaseAt(span, time);
          const color = span.status === 'error' && phase === 'done' ? '#f87171' : KIND_HEX[span.kind];
          const selected = span.id === selectedId;
          const progress =
            phase === 'pending' ? 0 : phase === 'done' ? 1 : (time - span.startMs) / Math.max(1, span.durationMs);
          const label = span.name.length > 20 ? `${span.name.slice(0, 19)}…` : span.name;
          return (
            <g
              key={span.id}
              transform={`translate(${x},${y})`}
              role="button"
              tabIndex={0}
              aria-pressed={selected}
              aria-label={`${KIND_LABEL[span.kind]} ${span.name}${span.note ? `, ${span.note}` : ''}, ${formatMs(
                span.durationMs,
              )}${span.status !== 'ok' ? `, ${span.status}` : ''}`}
              onClick={() => onSelect(span.id)}
              onKeyDown={(e) => onKey(e, span.id)}
              className="cursor-pointer outline-none [&:focus-visible>rect.frame]:stroke-indigo-200"
              opacity={phase === 'pending' ? 0.45 : 1}
            >
              <rect
                className="frame"
                width={NODE_W}
                height={NODE_H}
                rx={10}
                fill="#14123a"
                stroke={selected ? '#e0e7ff' : color}
                strokeWidth={selected ? 2.5 : 1.25}
                strokeDasharray={phase === 'pending' ? '5 4' : undefined}
              />
              <rect
                x={1}
                y={NODE_H - 5}
                width={(NODE_W - 2) * progress}
                height={4}
                rx={2}
                fill={color}
                className={phase === 'running' && !reducedMotion ? 'running-pulse' : undefined}
              />
              <circle cx={14} cy={17} r={4.5} fill={color} />
              <text x={25} y={21} fill="#e0e7ff" fontSize={12} fontFamily="var(--font-mono)">
                {label}
              </text>
              <text x={14} y={37} fill="#a5b4fc" fontSize={10.5} opacity={0.85}>
                {KIND_LABEL[span.kind]} · {formatMs(span.durationMs)}
                {span.status === 'error' ? ' · error' : span.status === 'blocked' ? ' · blocked' : ''}
                {(span.attempt ?? 1) > 1 ? ` · try ${span.attempt}` : ''}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
