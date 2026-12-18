import { useMemo, type ReactNode } from 'react';
import { CornerDownRight, Crosshair, MousePointerClick } from 'lucide-react';
import type { Span, Trace } from '../trace/schema';
import { formatInt, formatMs, formatUsd, spanCost, traceDuration } from '../trace/metrics';
import { JsonView } from './JsonView';
import { CAT_ICON, CAT_LABEL, CAT_TEXT, KIND_LABEL, categoryOf } from './kinds';
import { Kbd } from './Kbd';

interface Props {
  trace: Trace;
  span: Span | null;
  onSelect: (id: string) => void;
  onJump: (t: number) => void;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[88px_1fr] items-baseline gap-3 border-b border-line px-3 py-1.5">
      <dt className="text-2xs text-fg-3">{label}</dt>
      <dd className="min-w-0 text-xs break-words text-fg">{children}</dd>
    </div>
  );
}

const LinkButton = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <button
    type="button"
    onClick={onClick}
    className="inline-flex min-h-11 items-center gap-1 text-left text-brand-text underline-offset-2 hover:underline sm:min-h-6"
  >
    {children}
  </button>
);

export function Inspector({ trace, span, onSelect, onJump }: Props) {
  const total = useMemo(() => traceDuration(trace), [trace]);
  const byId = useMemo(() => new Map(trace.spans.map((s) => [s.id, s])), [trace]);
  const children = useMemo(() => (span ? trace.spans.filter((s) => s.parentId === span.id) : []), [trace, span]);

  if (!span) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center">
        <MousePointerClick size={20} className="text-fg-3" aria-hidden="true" />
        <p className="prose-sans text-sm text-fg-2">Select a span to see its arguments, result, timing and cost.</p>
        <p className="flex items-center gap-1.5 text-xs text-fg-3">
          or press <Kbd>j</Kbd> <Kbd>k</Kbd>
        </p>
      </div>
    );
  }

  const cat = categoryOf(span);
  const Icon = CAT_ICON[cat];
  const parent = span.parentId ? byId.get(span.parentId) : undefined;
  const retryOf = span.retryOf ? byId.get(span.retryOf) : undefined;
  const io =
    span.kind === 'tool'
      ? ['Arguments', 'Result']
      : span.kind === 'model'
        ? ['Prompt excerpt', 'Completion']
        : span.kind === 'guardrail'
          ? ['Checked action', 'Decision']
          : span.kind === 'human'
            ? ['Request', 'Response']
            : ['Input', 'Output'];
  const { input, output, ...meta } = span;
  const share = (span.durationMs / total) * 100;

  return (
    <div className="pb-4">
      <header className="space-y-1 px-3 pt-3 pb-3">
        <p className="label flex items-center gap-1.5">
          <Icon size={13} className={CAT_TEXT[cat]} aria-hidden="true" />
          {cat === 'error' || cat === 'retry' ? `${KIND_LABEL[span.kind]} · ${CAT_LABEL[cat]}` : KIND_LABEL[span.kind]}
        </p>
        <h2 className="text-sm font-semibold break-all text-fg">
          {span.server && <span className="text-fg-3">{span.server} › </span>}
          {span.name}
        </h2>
        {span.note && <p className="prose-sans text-sm text-fg-2">{span.note}</p>}
      </header>

      {span.error && (
        <div role="note" className="mx-3 mb-3 border-l-2 border-danger bg-danger-soft px-3 py-2">
          <p className="text-xs font-semibold text-danger">{span.error.code ?? 'Error'}</p>
          <p className="prose-sans mt-0.5 text-sm text-fg">{span.error.message}</p>
        </div>
      )}
      {span.status === 'blocked' && (
        <div role="note" className="prose-sans mx-3 mb-3 border-l-2 border-warn bg-warn-soft px-3 py-2 text-sm text-fg">
          The guardrail stopped this action and asked for review before the run could continue.
        </div>
      )}

      <dl className="border-t border-line">
        <Row label="Starts">
          <LinkButton onClick={() => onJump(span.startMs)}>
            <Crosshair size={12} aria-hidden="true" />
            {formatMs(span.startMs)}
          </LinkButton>
        </Row>
        <Row label="Duration">
          {formatMs(span.durationMs)} <span className="text-fg-3">· {share < 1 ? '<1' : Math.round(share)}% of run</span>
        </Row>
        {span.tokens && (
          <Row label="Tokens">
            {formatInt(span.tokens.input)} <span className="text-fg-3">in</span> · {formatInt(span.tokens.output)}{' '}
            <span className="text-fg-3">out</span>
          </Row>
        )}
        {(span.tokens || span.costUsd !== undefined) && <Row label="Cost">{formatUsd(spanCost(span, trace))}</Row>}
        <Row label="Status">
          <span className={span.status === 'error' ? 'text-danger' : span.status === 'blocked' ? 'text-warn' : 'text-ok'}>
            {span.status}
          </span>
        </Row>
        {span.attempt !== undefined && <Row label="Attempt">{span.attempt}</Row>}
        {retryOf && (
          <Row label="Retry of">
            <LinkButton onClick={() => onSelect(retryOf.id)}>{retryOf.id}</LinkButton>
          </Row>
        )}
        {parent && (
          <Row label="Parent">
            <LinkButton onClick={() => onSelect(parent.id)}>
              {parent.name} <span className="text-fg-3">({parent.id})</span>
            </LinkButton>
          </Row>
        )}
        {children.length > 0 && (
          <Row label="Children">
            <span className="flex flex-wrap gap-x-3 gap-y-0.5">
              {children.slice(0, 12).map((c) => (
                <LinkButton key={c.id} onClick={() => onSelect(c.id)}>
                  <CornerDownRight size={11} aria-hidden="true" />
                  {c.id}
                </LinkButton>
              ))}
              {children.length > 12 && <span className="text-fg-3">+{children.length - 12} more</span>}
            </span>
          </Row>
        )}
      </dl>

      <div className="space-y-3 px-3 pt-3">
      {input !== undefined && <JsonView label={io[0]} value={input} />}
      {output !== undefined && <JsonView label={io[1]} value={output} />}
      <details className="group">
        <summary className="flex h-11 cursor-pointer list-none items-center gap-1.5 text-xs text-fg-3 select-none hover:text-fg sm:h-7">
          <span className="transition-transform duration-100 group-open:rotate-90" aria-hidden="true">
            ›
          </span>
          Raw span metadata
        </summary>
        <div className="mt-2">
          <JsonView label="Span metadata" value={meta} maxHeightClass="max-h-56" />
        </div>
      </details>
      </div>
    </div>
  );
}
