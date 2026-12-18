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
        className={`relative w-full border-b border-line px-3 py-2 text-left focus-visible:-outline-offset-2 ${current ? 'bg-selected' : 'hover:bg-surface-3'}`}
      >
        {current && <span aria-hidden="true" className="playhead absolute inset-y-0 left-0 w-0.5" />}
        <span className={`line-clamp-2 block pr-6 text-xs ${current ? 'font-medium text-fg' : 'text-fg-2 group-hover:text-fg'}`}>{trace.title}</span>
        <span className="mt-0.5 flex items-center gap-2.5 text-2xs text-fg-3">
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
          className="absolute top-0 right-0 grid h-11 w-11 place-items-center rounded-sm text-fg-3 transition-opacity hover:bg-surface-3 hover:text-fg focus-visible:opacity-100 sm:top-1 sm:right-1 sm:h-6 sm:w-6 fine:opacity-0 fine:group-hover:opacity-100"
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
      <div className="flex-1">
        <section>
          <h2 className="label flex h-8 items-center justify-between border-b border-line bg-surface-2 px-3">
            Recorded runs <span>{demo.length}</span>
          </h2>
          <ul>
            {demo.map((t) => (
              <Item key={t.id} trace={t} current={t.id === currentId} onOpen={() => onOpen(t.id)} />
            ))}
          </ul>
        </section>
        <section>
          <h2 className="label flex h-8 items-center justify-between border-b border-line bg-surface-2 px-3">
            Imported <span>{imported.length}</span>
          </h2>
          {imported.length === 0 ? (
            <p className="prose-sans px-3 py-2.5 text-xs leading-5 text-fg-3">
              Traces you import stay in this browser.{' '}
              <button type="button" onClick={onImport} className="inline-flex min-h-11 items-center text-brand-text underline underline-offset-2 sm:min-h-0">
                Import one
              </button>
            </p>
          ) : (
            <ul>
              {imported.map((t) => (
                <Item key={t.id} trace={t} current={t.id === currentId} onOpen={() => onOpen(t.id)} onRemove={() => onRemove(t.id)} />
              ))}
            </ul>
          )}
        </section>
      </div>
      <footer className="space-y-1 border-t border-line px-3 py-3 text-2xs leading-5 text-fg-3">
        <p className="flex items-start gap-1.5">
          <span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 bg-warn" />
          Recorded demo traces · no live model calls
        </p>
        <p>Fictional traces. Built with AI-assisted engineering (Claude Code).</p>
        <p>
          <a className="inline-flex min-h-11 items-center text-fg-2 underline-offset-2 hover:text-fg hover:underline sm:min-h-0" href="https://github.com/muzz56/agent-trace-lab">
            Source
          </a>
          {' · '}
          <a className="inline-flex min-h-11 items-center text-fg-2 underline-offset-2 hover:text-fg hover:underline sm:min-h-0" href="https://muzz56.github.io/portfolio/">
            Portfolio
          </a>
        </p>
      </footer>
    </nav>
  );
}
