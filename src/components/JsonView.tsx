import { useState, type ReactNode } from 'react';

function renderValue(value: unknown, indent: number, keyPrefix: string): ReactNode[] {
  const pad = '  '.repeat(indent);
  const padIn = '  '.repeat(indent + 1);
  if (value === null) return [<span key={keyPrefix} className="text-slate-400">null</span>];
  if (typeof value === 'string')
    return [<span key={keyPrefix} className="text-emerald-300">{JSON.stringify(value)}</span>];
  if (typeof value === 'number')
    return [<span key={keyPrefix} className="text-amber-300">{String(value)}</span>];
  if (typeof value === 'boolean')
    return [<span key={keyPrefix} className="text-pink-300">{String(value)}</span>];
  if (Array.isArray(value)) {
    if (value.length === 0) return [<span key={keyPrefix}>[]</span>];
    const out: ReactNode[] = [<span key={`${keyPrefix}-o`}>{'[\n'}</span>];
    value.forEach((item, i) => {
      out.push(<span key={`${keyPrefix}-p${i}`}>{padIn}</span>);
      out.push(...renderValue(item, indent + 1, `${keyPrefix}-${i}`));
      out.push(<span key={`${keyPrefix}-c${i}`}>{i < value.length - 1 ? ',\n' : '\n'}</span>);
    });
    out.push(<span key={`${keyPrefix}-e`}>{`${pad}]`}</span>);
    return out;
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) return [<span key={keyPrefix}>{'{}'}</span>];
    const out: ReactNode[] = [<span key={`${keyPrefix}-o`}>{'{\n'}</span>];
    entries.forEach(([k, v], i) => {
      out.push(
        <span key={`${keyPrefix}-k${i}`}>
          {padIn}
          <span className="text-sky-300">{JSON.stringify(k)}</span>
          <span className="text-slate-500">: </span>
        </span>,
      );
      out.push(...renderValue(v, indent + 1, `${keyPrefix}-${i}`));
      out.push(<span key={`${keyPrefix}-c${i}`}>{i < entries.length - 1 ? ',\n' : '\n'}</span>);
    });
    out.push(<span key={`${keyPrefix}-e`}>{`${pad}}`}</span>);
    return out;
  }
  return [<span key={keyPrefix}>{String(value)}</span>];
}

interface Props {
  value: unknown;
  label: string;
  maxHeightClass?: string;
}

export function JsonView({ value, label, maxHeightClass = 'max-h-72' }: Props) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(value, null, 2));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };
  return (
    <section aria-label={label} className="rounded-lg border border-indigo-500/20 bg-[#0a0920]">
      <div className="flex items-center justify-between border-b border-indigo-500/15 px-3 py-1.5">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-indigo-200/80">{label}</h4>
        <button
          type="button"
          onClick={copy}
          className="rounded px-2 py-0.5 text-xs text-indigo-200 hover:bg-indigo-500/20"
          aria-label={`Copy ${label} as JSON`}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre
        tabIndex={0}
        className={`${maxHeightClass} overflow-auto px-3 py-2 font-mono text-[12px] leading-relaxed text-slate-200`}
      >
        <code>{renderValue(value, 0, 'r')}</code>
      </pre>
    </section>
  );
}
