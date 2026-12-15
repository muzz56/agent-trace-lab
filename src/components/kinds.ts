import type { Span, SpanKind } from '../trace/schema';

export const KIND_LABEL: Record<SpanKind, string> = {
  agent: 'Agent',
  model: 'Model turn',
  tool: 'Tool call',
  guardrail: 'Guardrail',
  human: 'Human',
};

/** Tailwind classes per span kind: bar fill, text accent, dot. */
export const KIND_STYLE: Record<SpanKind, { bar: string; text: string; dot: string; ring: string }> = {
  agent: { bar: 'bg-indigo-400/70', text: 'text-indigo-300', dot: 'bg-indigo-400', ring: 'ring-indigo-400' },
  model: { bar: 'bg-violet-400', text: 'text-violet-300', dot: 'bg-violet-400', ring: 'ring-violet-400' },
  tool: { bar: 'bg-sky-400', text: 'text-sky-300', dot: 'bg-sky-400', ring: 'ring-sky-400' },
  guardrail: { bar: 'bg-amber-400', text: 'text-amber-300', dot: 'bg-amber-400', ring: 'ring-amber-400' },
  human: { bar: 'bg-pink-400', text: 'text-pink-300', dot: 'bg-pink-400', ring: 'ring-pink-400' },
};

/** Hex values for SVG, matching the Tailwind palette above. */
export const KIND_HEX: Record<SpanKind, string> = {
  agent: '#818cf8',
  model: '#a78bfa',
  tool: '#38bdf8',
  guardrail: '#fbbf24',
  human: '#f472b6',
};

export function spanLabel(span: Span): string {
  return span.server ? `${span.server} › ${span.name}` : span.name;
}

export function statusBadge(span: Span): { label: string; className: string } | null {
  if (span.status === 'error') return { label: span.error?.code ?? 'error', className: 'bg-red-500/15 text-red-300 ring-red-500/40' };
  if (span.status === 'blocked') return { label: 'blocked', className: 'bg-amber-500/15 text-amber-200 ring-amber-500/40' };
  if ((span.attempt ?? 1) > 1) return { label: `retry #${(span.attempt ?? 1) - 1}`, className: 'bg-sky-500/15 text-sky-200 ring-sky-500/40' };
  return null;
}
