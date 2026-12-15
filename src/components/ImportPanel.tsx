import { useId, useRef, useState, type DragEvent } from 'react';
import { AlertTriangle, FileJson, Upload } from 'lucide-react';
import { parseTraceText, type FriendlyIssue, type Trace } from '../trace/schema';
import { JsonView } from './JsonView';

interface Props {
  onImport: (trace: Trace) => void;
  existingIds: string[];
}

export const SAMPLE_TRACE = {
  schemaVersion: '1',
  id: 'weather-lookup-0412',
  title: 'Weather agent: one rate-limited call',
  task: 'weather-lookup',
  agent: { name: 'forecast-agent', model: 'any-model' },
  startedAt: '2026-12-11T07:42:10.000Z',
  pricing: { inputPerMTok: 1, outputPerMTok: 5 },
  spans: [
    { id: 'root', kind: 'agent', name: 'forecast-agent', startMs: 0, durationMs: 2480, input: { message: 'Do I need a coat in Oslo tomorrow morning?' } },
    {
      id: 'm1',
      parentId: 'root',
      kind: 'model',
      name: 'llm.generate',
      startMs: 0,
      durationMs: 880,
      tokens: { input: 412, output: 38 },
      output: { tool_calls: [{ name: 'get_forecast', arguments: { city: 'Oslo', hour: 8 } }] },
    },
    {
      id: 't1',
      parentId: 'root',
      kind: 'tool',
      name: 'get_forecast',
      server: 'weather-mcp',
      startMs: 900,
      durationMs: 410,
      status: 'error',
      input: { city: 'Oslo', hour: 8 },
      error: { code: 'RATE_LIMITED', message: 'Retry after 250 ms' },
    },
    {
      id: 't2',
      parentId: 'root',
      kind: 'tool',
      name: 'get_forecast',
      server: 'weather-mcp',
      attempt: 2,
      retryOf: 't1',
      startMs: 1560,
      durationMs: 290,
      input: { city: 'Oslo', hour: 8 },
      output: { tempC: -4, feelsLikeC: -9, sky: 'light snow' },
    },
    {
      id: 'm2',
      parentId: 'root',
      kind: 'model',
      name: 'llm.generate',
      startMs: 1870,
      durationMs: 610,
      tokens: { input: 530, output: 61 },
      output: { text: 'Yes. It will be −4 °C with light snow at 8:00, feeling like −9 °C.' },
    },
  ],
};

const FIELDS: [string, string][] = [
  ['schemaVersion', '"1"'],
  ['id · title · task', 'strings; runs that share a task can be compared'],
  ['agent', '{ name, model }'],
  ['spans[]', 'id, kind, name, startMs, durationMs'],
  ['kind', 'agent · model · tool · guardrail · human'],
  ['status', 'ok · error · blocked (default ok)'],
  ['optional', 'parentId, server, attempt, retryOf, input, output, error, tokens, costUsd, note'],
];

const MAX_BYTES = 2_000_000;

export function ImportPanel({ onImport, existingIds }: Props) {
  const [text, setText] = useState('');
  const [issues, setIssues] = useState<FriendlyIssue[] | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const errorsId = useId();
  const helpId = useId();

  const validate = (value: string) => {
    const result = parseTraceText(value);
    if (!result.ok) {
      setIssues(result.issues);
      return;
    }
    let trace = result.trace;
    if (existingIds.includes(trace.id)) trace = { ...trace, id: `${trace.id}-${Date.now().toString(36)}` };
    setIssues(null);
    setText('');
    onImport(trace);
  };

  const readFile = async (file: File) => {
    if (file.size > MAX_BYTES) {
      setIssues([{ where: file.name, message: 'This file is over 2 MB. Trim large payloads (for example long prompts) and try again.' }]);
      return;
    }
    const content = await file.text();
    setText(content);
    validate(content);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void readFile(file);
    else {
      const dropped = e.dataTransfer.getData('text/plain');
      if (dropped) {
        setText(dropped);
        validate(dropped);
      }
    }
  };

  return (
    <div className="mx-auto grid w-full max-w-[1280px] gap-6 px-4 py-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_400px]">
      <section aria-labelledby="import-title" className="min-w-0 space-y-4">
        <header>
          <h1 id="import-title" className="text-xl font-semibold tracking-[-0.02em]">
            Import a trace
          </h1>
          <p id={helpId} className="mt-1 max-w-[68ch] text-sm text-fg-2">
            Open your own agent run in the timeline. The file is read and checked in this tab only: nothing is uploaded,
            and no model is called.
          </p>
        </header>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`card overflow-hidden border border-dashed transition-colors ${
            dragging ? 'border-brand-line bg-brand-soft' : 'border-line-strong'
          }`}
        >
          <div className="flex flex-col items-start gap-3 border-b border-dashed border-line-strong p-4 sm:flex-row sm:items-center">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-surface-2 text-fg-2 ring-1 ring-line">
              <Upload size={18} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-fg">Drop a .json trace anywhere in this box</p>
              <p className="text-xs text-fg-3">or paste it below. Up to 2 MB, schema version 1.</p>
            </div>
            <div className="flex w-full gap-2 sm:w-auto">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="h-11 flex-1 rounded-lg bg-surface-2 px-3 text-sm font-medium text-fg ring-1 ring-line-strong transition-colors hover:bg-surface-3 sm:h-8 sm:flex-none"
              >
                Choose file…
              </button>
              <button
                type="button"
                onClick={() => {
                  setText(JSON.stringify(SAMPLE_TRACE, null, 2));
                  setIssues(null);
                }}
                className="h-11 flex-1 rounded-lg bg-surface-2 px-3 text-sm font-medium text-fg ring-1 ring-line-strong transition-colors hover:bg-surface-3 sm:h-8 sm:flex-none"
              >
                Paste the sample
              </button>
            </div>
          </div>
          <label htmlFor="trace-json" className="sr-only">
            Trace JSON
          </label>
          <textarea
            id="trace-json"
            value={text}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            rows={14}
            aria-describedby={`${helpId}${issues ? ` ${errorsId}` : ''}`}
            aria-invalid={issues ? true : undefined}
            placeholder={'{\n  "schemaVersion": "1",\n  "id": "my-run",\n  "spans": [ … ]\n}'}
            className="scroll-thin block w-full resize-y bg-well p-4 font-mono text-[12.5px] leading-relaxed text-fg placeholder:text-fg-3 focus-visible:outline-offset-[-2px]"
          />
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void readFile(file);
              e.target.value = '';
            }}
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => validate(text)}
            disabled={!text.trim()}
            className="h-11 rounded-lg bg-brand px-4 text-sm font-semibold text-brand-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_1px_2px_rgb(0_0_0/0.25)] transition-[filter,box-shadow] hover:brightness-110 hover:shadow-[var(--brand-glow)] disabled:cursor-not-allowed disabled:opacity-40 sm:h-9"
          >
            Validate and open
          </button>
          <span className="text-xs text-fg-3">{text.trim() ? `${(new Blob([text]).size / 1024).toFixed(1)} KB` : 'Nothing pasted yet'}</span>
        </div>

        {issues && (
          <div id={errorsId} role="alert" className="anim-pop overflow-hidden rounded-lg border border-danger/40">
            <div className="flex items-center gap-2 bg-danger-soft px-4 py-2.5">
              <AlertTriangle size={15} className="text-danger" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-fg">
                {issues.length === 1 ? 'One thing to fix' : `${issues.length} things to fix`} before this trace can open
              </h2>
            </div>
            <ul className="divide-y divide-line">
              {issues.map((issue, i) => (
                <li key={i} className="grid gap-1 px-4 py-2 text-sm sm:grid-cols-[minmax(120px,200px)_1fr] sm:gap-3">
                  <code className="font-mono text-[12px] text-danger">{issue.where}</code>
                  <span className="text-fg-2">{issue.message}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <aside aria-labelledby="schema-title" className="min-w-0 space-y-3">
        <h2 id="schema-title" className="flex items-center gap-2 text-sm font-semibold">
          <FileJson size={15} className="text-fg-3" aria-hidden="true" /> Schema at a glance
        </h2>
        <dl className="card divide-y divide-line px-3 text-sm">
          {FIELDS.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[124px_1fr] gap-3 py-1.5">
              <dt className="font-mono text-[12px] text-fg">{k}</dt>
              <dd className="text-xs leading-5 text-fg-2">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-fg-3">
          Times are milliseconds from the start of the run. The full reference is in the{' '}
          <a className="text-brand-text underline underline-offset-2" href="https://github.com/muzz56/agent-trace-lab#trace-schema">
            README
          </a>
          .
        </p>
        <JsonView label="Sample trace" value={SAMPLE_TRACE} maxHeightClass="max-h-[360px]" />
      </aside>
    </div>
  );
}
