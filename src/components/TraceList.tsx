import { CircleX, RotateCw, ShieldAlert, X } from 'lucide-react';
import type { Trace } from '../trace/schema';
import { formatMs, totalsAt, traceDuration } from '../trace/metrics';

interface Props {
  demo: Trace[];
  imported: Trace[];
  currentId: string;
  onOpen: (id: string) => void;
  onRemove: (id: string) => void;
  onImport: () => void;
}

function Item({ trace, current, onOpen, onRemove }: { trace: Trace; current: boolean; onOpen: () => void; onRemove?: () => void }) {
  const t = totalsAt(trace);
  return (
    <li className="group relative">
      <button
        type="button"
        onClick={onOpen}
        aria-current={current ? 'true' : undefined}
        className={`relative w-full rounded-[10px] px-3 py-2.5 text-left transition-colors duration-200 ${current ? 'bg-selected shadow-[var(--card-shadow)]' : 'hover:bg-surface-3'}`}
      >
        {current && <span aria-hidden="true" className="playhead absolute inset-y-2.5 left-0 w-[3px] rounded-r-full" />}
        <span className={`line-clamp-2 block pr-5 text-sm leading-5 ${current ? 'font-medium text-fg' : 'text-fg-2 group-hover:text-fg'}`}>{trace.title}</span>
        <span className="mt-0.5 flex items-center gap-2.5 font-mono text-[11px] text-fg-3 tabular-nums">
          <span>{formatMs(traceDuration(trace))}</span>
          <span>{trace.spans.length} spans</span>
          {t.errors > 0 && (
            <span className="flex items-center gap-0.5 text-fg-2" title={`${t.errors} ${t.errors === 1 ? 'error' : 'errors'}`}>
              <CircleX size={11} className="text-cat-error" aria-hidden="true" />
              {t.errors}
            </span>
          )}
          {t.retries > 0 && (
            <span className="flex items-center gap-0.5 text-fg-2" title={`${t.retries} ${t.retries === 1 ? 'retry' : 'retries'}`}>
              <RotateCw size={11} className="text-cat-retry" aria-hidden="true" />
              {t.retries}
            </span>
          )}
          {t.blocked > 0 && (
            <span className="flex items-center gap-0.5 text-fg-2" title={`${t.blocked} guardrail ${t.blocked === 1 ? 'stop' : 'stops'}`}>
              <ShieldAlert size={11} className="text-cat-guardrail" aria-hidden="true" />
              {t.blocked}
            </span>
          )}
        </span>
      </button>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${trace.title}`}
          className="absolute top-1.5 right-1.5 grid h-6 w-6 place-items-center rounded-md text-fg-3 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-surface-3 hover:text-fg focus-visible:opacity-100"
        >
          <X size={13} />
        </button>
      )}
    </li>
  );
}

export function TraceList({ demo, imported, currentId, onOpen, onRemove, onImport }: Props) {
  return (
    <nav aria-label="Traces" className="scroll-thin flex h-full flex-col overflow-y-auto">
      <div className="flex-1 space-y-4 p-2.5">
        <section>
          <h2 className="flex items-center justify-between px-2.5 pt-1 pb-1.5 text-2xs font-medium text-fg-3">
            Recorded runs <span className="font-mono">{demo.length}</span>
          </h2>
          <ul className="space-y-1">
            {demo.map((t) => (
              <Item key={t.id} trace={t} current={t.id === currentId} onOpen={() => onOpen(t.id)} />
            ))}
          </ul>
        </section>
        <section>
          <h2 className="flex items-center justify-between px-2.5 pt-1 pb-1.5 text-2xs font-medium text-fg-3">
            Imported <span className="font-mono">{imported.length}</span>
          </h2>
          {imported.length === 0 ? (
            <p className="px-2.5 text-xs leading-5 text-fg-3">
              Traces you import stay in this browser.{' '}
              <button type="button" onClick={onImport} className="text-brand-text underline underline-offset-2">
                Import one
              </button>
            </p>
          ) : (
            <ul className="space-y-px">
              {imported.map((t) => (
                <Item key={t.id} trace={t} current={t.id === currentId} onOpen={() => onOpen(t.id)} onRemove={() => onRemove(t.id)} />
              ))}
            </ul>
          )}
        </section>
      </div>
      <footer className="space-y-1 border-t border-line p-4 text-xs leading-5 text-fg-3">
        <p>Fictional traces. Built with AI-assisted engineering (Claude Code).</p>
        <p>
          <a className="text-fg-2 underline-offset-2 hover:text-fg hover:underline" href="https://github.com/muzz56/agent-trace-lab">
            Source
          </a>
          {' · '}
          <a className="text-fg-2 underline-offset-2 hover:text-fg hover:underline" href="https://muzz56.github.io/portfolio/">
            Portfolio
          </a>
        </p>
      </footer>
    </nav>
  );
}
