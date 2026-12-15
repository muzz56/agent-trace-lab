import type { Span, Trace } from '../trace/schema';
import { formatInt, formatMs, formatUsd, spanCost } from '../trace/metrics';
import { JsonView } from './JsonView';
import { KIND_LABEL, KIND_STYLE, spanLabel, statusBadge } from './kinds';

interface Props {
  trace: Trace;
  span: Span | null;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-indigo-950/60 px-3 py-2">
      <dt className="text-[11px] uppercase tracking-wide text-indigo-200/60">{label}</dt>
      <dd className="font-mono text-sm text-indigo-50">{value}</dd>
    </div>
  );
}

export function Inspector({ trace, span }: Props) {
  if (!span) {
    return (
      <div className="rounded-xl border border-dashed border-indigo-500/30 p-6 text-sm text-indigo-200/70">
        Select a span in the timeline or graph to see its arguments, result, timing and cost.
      </div>
    );
  }
  const style = KIND_STYLE[span.kind];
  const badge = statusBadge(span);
  const ioLabels =
    span.kind === 'tool'
      ? ['Arguments', 'Result']
      : span.kind === 'model'
        ? ['Prompt (excerpt)', 'Completion']
        : span.kind === 'guardrail'
          ? ['Checked action', 'Decision']
          : span.kind === 'human'
            ? ['Request', 'Response']
            : ['Input', 'Output'];
  const { input, output, ...meta } = span;

  return (
    <div className="space-y-3">
      <header>
        <p className={`text-xs font-semibold uppercase tracking-wide ${style.text}`}>{KIND_LABEL[span.kind]}</p>
        <h3 className="mt-0.5 flex flex-wrap items-center gap-2 break-all font-mono text-base text-white">
          {spanLabel(span)}
          {badge && (
            <span className={`rounded px-1.5 py-px font-sans text-[11px] font-semibold ring-1 ${badge.className}`}>
              {badge.label}
            </span>
          )}
        </h3>
        {span.note && <p className="mt-1 text-sm text-indigo-200/80">{span.note}</p>}
      </header>

      <dl className="grid grid-cols-2 gap-2">
        <Stat label="Starts at" value={formatMs(span.startMs)} />
        <Stat label="Latency" value={formatMs(span.durationMs)} />
        {span.tokens && <Stat label="Tokens in / out" value={`${formatInt(span.tokens.input)} / ${formatInt(span.tokens.output)}`} />}
        {(span.tokens || span.costUsd !== undefined) && <Stat label="Cost (illustrative)" value={formatUsd(spanCost(span, trace))} />}
        {span.attempt !== undefined && <Stat label="Attempt" value={String(span.attempt)} />}
        <Stat label="Status" value={span.status} />
      </dl>

      {span.error && (
        <div role="note" className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          <p className="font-mono text-xs font-semibold">{span.error.code ?? 'Error'}</p>
          <p>{span.error.message}</p>
        </div>
      )}

      {input !== undefined && <JsonView label={ioLabels[0]} value={input} />}
      {output !== undefined && <JsonView label={ioLabels[1]} value={output} />}
      <details className="group">
        <summary className="cursor-pointer select-none text-xs font-semibold uppercase tracking-wide text-indigo-200/70 hover:text-indigo-100">
          Span metadata
        </summary>
        <div className="mt-2">
          <JsonView label="Span metadata" value={meta} maxHeightClass="max-h-56" />
        </div>
      </details>
    </div>
  );
}
