import { type ReactNode } from 'react';
import { Copy } from 'lucide-react';
import { useToast } from './Toasts';

function renderValue(value: unknown, indent: number, keyPrefix: string): ReactNode[] {
  const pad = '  '.repeat(indent);
  const padIn = '  '.repeat(indent + 1);
  if (value === null) return [<span key={keyPrefix} className="text-[var(--syn-null)]">null</span>];
  if (typeof value === 'string')
    return [<span key={keyPrefix} className="text-[var(--syn-string)]">{JSON.stringify(value)}</span>];
  if (typeof value === 'number')
    return [<span key={keyPrefix} className="text-[var(--syn-number)]">{String(value)}</span>];
  if (typeof value === 'boolean')
    return [<span key={keyPrefix} className="text-[var(--syn-bool)]">{String(value)}</span>];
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
          <span className="text-[var(--syn-key)]">{JSON.stringify(k)}</span>
          <span className="text-fg-3">: </span>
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

export function JsonView({ value, label, maxHeightClass = 'max-h-80' }: Props) {
  const toast = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(value, null, 2));
      toast({ message: `${label} copied as JSON` });
    } catch {
      toast({ message: 'Copy was blocked by the browser. Select the text instead.' });
    }
  };
  return (
    <section aria-label={label} className="overflow-hidden rounded-md border border-line">
      <div className="flex h-8 items-center justify-between border-b border-line bg-surface-2 pr-1 pl-3">
        <h4 className="text-xs font-medium text-fg-2">{label}</h4>
        <button
          type="button"
          onClick={copy}
          className="flex h-7 items-center gap-1.5 rounded px-2 text-2xs text-fg-3 hover:bg-surface-3 hover:text-fg"
          aria-label={`Copy ${label} as JSON`}
        >
          <Copy size={12} aria-hidden="true" /> Copy
        </button>
      </div>
      <pre
        tabIndex={0}
        aria-label={`${label} JSON`}
        className={`${maxHeightClass} scroll-thin overflow-auto bg-surface px-3 py-2.5 font-mono text-[12px] leading-[1.6] text-fg`}
      >
        <code>{renderValue(value, 0, 'r')}</code>
      </pre>
    </section>
  );
}
