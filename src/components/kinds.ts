import { Cpu, ShieldAlert, UserCheck, Workflow, Wrench, RotateCw, CircleX, type LucideIcon } from 'lucide-react';
import type { Span } from '../trace/schema';

/** Display category: a span's kind, overridden by error and retry so they read at a glance. */
export type Category = 'agent' | 'model' | 'tool' | 'retry' | 'error' | 'guardrail' | 'human';

export const CATEGORIES: Category[] = ['agent', 'model', 'tool', 'retry', 'error', 'guardrail', 'human'];

export function categoryOf(span: Span): Category {
  if (span.status === 'error') return 'error';
  if (span.kind === 'guardrail') return 'guardrail';
  if (span.kind === 'tool' && ((span.attempt ?? 1) > 1 || span.retryOf)) return 'retry';
  return span.kind;
}

export const CAT_LABEL: Record<Category, string> = {
  agent: 'Agent',
  model: 'Model',
  tool: 'Tool',
  retry: 'Retry',
  error: 'Error',
  guardrail: 'Guardrail',
  human: 'Human',
};

export const KIND_LABEL: Record<Span['kind'], string> = {
  agent: 'Agent run',
  model: 'Model turn',
  tool: 'Tool call',
  guardrail: 'Guardrail',
  human: 'Human step',
};

/** Static class names so Tailwind can see them. */
export const CAT_BG: Record<Category, string> = {
  agent: 'bg-cat-agent',
  model: 'bg-cat-model',
  tool: 'bg-cat-tool',
  retry: 'bg-cat-retry',
  error: 'bg-cat-error',
  guardrail: 'bg-cat-guardrail',
  human: 'bg-cat-human',
};

export const CAT_TEXT: Record<Category, string> = {
  agent: 'text-cat-agent',
  model: 'text-cat-model',
  tool: 'text-cat-tool',
  retry: 'text-cat-retry',
  error: 'text-cat-error',
  guardrail: 'text-cat-guardrail',
  human: 'text-cat-human',
};

export const CAT_VAR: Record<Category, string> = {
  agent: 'var(--cat-agent)',
  model: 'var(--cat-model)',
  tool: 'var(--cat-tool)',
  retry: 'var(--cat-retry)',
  error: 'var(--cat-error)',
  guardrail: 'var(--cat-guardrail)',
  human: 'var(--cat-human)',
};

export const CAT_ICON: Record<Category, LucideIcon> = {
  agent: Workflow,
  model: Cpu,
  tool: Wrench,
  retry: RotateCw,
  error: CircleX,
  guardrail: ShieldAlert,
  human: UserCheck,
};

export function spanLabel(span: Span): string {
  return span.server ? `${span.server} › ${span.name}` : span.name;
}

export function statusText(span: Span): string | null {
  if (span.status === 'error') return span.error?.code ?? 'error';
  if (span.status === 'blocked') return 'blocked';
  if ((span.attempt ?? 1) > 1) return `attempt ${span.attempt}`;
  return null;
}
