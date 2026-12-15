import { z } from 'zod';

/**
 * Agent Trace Lab trace format, version 1.
 * Documented in the README under "Trace schema". Keep the two in step.
 */

export const SPAN_KINDS = ['agent', 'model', 'tool', 'guardrail', 'human'] as const;
export const SPAN_STATUSES = ['ok', 'error', 'blocked'] as const;

const nonNegative = (label: string) =>
  z.number({ error: `${label} must be a number` }).min(0, { error: `${label} cannot be negative` });

export const TokensSchema = z.object({
  input: z.number().int().min(0),
  output: z.number().int().min(0),
});

export const SpanSchema = z.object({
  id: z.string().min(1, { error: 'id cannot be empty' }),
  parentId: z.string().min(1).nullable().optional(),
  kind: z.enum(SPAN_KINDS, { error: `kind must be one of: ${SPAN_KINDS.join(', ')}` }),
  name: z.string().min(1, { error: 'name cannot be empty' }),
  startMs: nonNegative('startMs'),
  durationMs: nonNegative('durationMs'),
  status: z.enum(SPAN_STATUSES, { error: `status must be one of: ${SPAN_STATUSES.join(', ')}` }).default('ok'),
  server: z.string().optional(),
  attempt: z.number().int().min(1).optional(),
  retryOf: z.string().optional(),
  input: z.unknown().optional(),
  output: z.unknown().optional(),
  error: z
    .object({
      code: z.string().optional(),
      message: z.string(),
    })
    .optional(),
  tokens: TokensSchema.optional(),
  costUsd: nonNegative('costUsd').optional(),
  note: z.string().optional(),
});

export const TraceSchema = z
  .object({
    schemaVersion: z.literal('1', { error: 'schemaVersion must be the string "1"' }),
    id: z.string().min(1),
    title: z.string().min(1),
    task: z.string().min(1, { error: 'task is used to pair runs for the diff view; give it a short key' }),
    description: z.string().optional(),
    agent: z.object({
      name: z.string().min(1),
      model: z.string().min(1),
    }),
    startedAt: z.string().optional(),
    pricing: z
      .object({
        inputPerMTok: nonNegative('pricing.inputPerMTok'),
        outputPerMTok: nonNegative('pricing.outputPerMTok'),
      })
      .optional(),
    spans: z.array(SpanSchema).min(1, { error: 'a trace needs at least one span' }),
  })
  .superRefine((trace, ctx) => {
    const ids = new Map<string, number>();
    trace.spans.forEach((span, i) => {
      if (ids.has(span.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['spans', i, 'id'],
          message: `duplicate span id "${span.id}" (also used by spans[${ids.get(span.id)}])`,
        });
      } else {
        ids.set(span.id, i);
      }
    });
    trace.spans.forEach((span, i) => {
      if (span.parentId && !ids.has(span.parentId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['spans', i, 'parentId'],
          message: `parentId "${span.parentId}" does not match any span id`,
        });
      }
      if (span.parentId && span.parentId === span.id) {
        ctx.addIssue({ code: 'custom', path: ['spans', i, 'parentId'], message: 'a span cannot be its own parent' });
      }
      if (span.retryOf && !ids.has(span.retryOf)) {
        ctx.addIssue({
          code: 'custom',
          path: ['spans', i, 'retryOf'],
          message: `retryOf "${span.retryOf}" does not match any span id`,
        });
      }
    });
    // Detect parent cycles (a -> b -> a).
    const parentOf = new Map(trace.spans.map((s) => [s.id, s.parentId ?? null]));
    trace.spans.forEach((span, i) => {
      const seen = new Set<string>([span.id]);
      let cur = parentOf.get(span.id) ?? null;
      while (cur) {
        if (seen.has(cur)) {
          ctx.addIssue({ code: 'custom', path: ['spans', i, 'parentId'], message: 'parentId chain loops back on itself' });
          return;
        }
        seen.add(cur);
        cur = parentOf.get(cur) ?? null;
      }
    });
  });

export type Span = z.infer<typeof SpanSchema>;
export type Trace = z.infer<typeof TraceSchema>;
export type SpanKind = (typeof SPAN_KINDS)[number];
export type SpanStatus = (typeof SPAN_STATUSES)[number];

export interface FriendlyIssue {
  where: string;
  message: string;
}

export type ParseResult =
  | { ok: true; trace: Trace }
  | { ok: false; issues: FriendlyIssue[] };

function formatPath(path: ReadonlyArray<PropertyKey>): string {
  if (path.length === 0) return 'trace';
  return path
    .map((p, i) => (typeof p === 'number' ? `[${p}]` : i === 0 ? String(p) : `.${String(p)}`))
    .join('');
}

function describeJsonError(text: string, err: unknown): FriendlyIssue {
  const raw = err instanceof Error ? err.message : String(err);
  const pos = /position (\d+)/i.exec(raw);
  if (pos) {
    const offset = Number(pos[1]);
    const before = text.slice(0, offset);
    const line = before.split('\n').length;
    const col = offset - before.lastIndexOf('\n');
    return { where: `line ${line}, column ${col}`, message: `This is not valid JSON: ${raw}` };
  }
  return { where: 'JSON', message: `This is not valid JSON: ${raw}` };
}

/** Parse and validate JSON text into a Trace, with errors written for people. */
export function parseTraceText(text: string): ParseResult {
  if (!text.trim()) {
    return { ok: false, issues: [{ where: 'input', message: 'Paste or drop a trace JSON file to get started.' }] };
  }
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (err) {
    return { ok: false, issues: [describeJsonError(text, err)] };
  }
  return validateTrace(data);
}

export function validateTrace(data: unknown): ParseResult {
  const result = TraceSchema.safeParse(data);
  if (result.success) return { ok: true, trace: result.data };
  const issues = result.error.issues.slice(0, 12).map((issue) => {
    let message = issue.message;
    if (issue.code === 'invalid_type' && /received undefined/i.test(message)) {
      message = 'is required but missing';
    }
    return { where: formatPath(issue.path), message };
  });
  if (result.error.issues.length > 12) {
    issues.push({ where: '…', message: `and ${result.error.issues.length - 12} more problems` });
  }
  return { ok: false, issues };
}
