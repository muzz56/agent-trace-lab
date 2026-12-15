import { useId, useRef, useState, type DragEvent } from 'react';
import { parseTraceText, type FriendlyIssue, type Trace } from '../trace/schema';

interface Props {
  onImport: (trace: Trace) => void;
  existingIds: string[];
}

const EXAMPLE = {
  schemaVersion: '1',
  id: 'my-first-trace',
  title: 'My agent run',
  task: 'weather-lookup',
  agent: { name: 'my-agent', model: 'any-model' },
  pricing: { inputPerMTok: 1, outputPerMTok: 5 },
  spans: [
    { id: 'root', kind: 'agent', name: 'my-agent', startMs: 0, durationMs: 2400, input: { message: 'Weather in Oslo?' } },
    {
      id: 'm1',
      parentId: 'root',
      kind: 'model',
      name: 'llm.generate',
      startMs: 0,
      durationMs: 900,
      tokens: { input: 420, output: 40 },
      output: { tool_calls: [{ name: 'get_weather', arguments: { city: 'Oslo' } }] },
    },
    {
      id: 't1',
      parentId: 'root',
      kind: 'tool',
      name: 'get_weather',
      server: 'weather-mcp',
      startMs: 920,
      durationMs: 600,
      status: 'error',
      error: { code: 'RATE_LIMITED', message: 'try again in 200 ms' },
    },
    {
      id: 't2',
      parentId: 'root',
      kind: 'tool',
      name: 'get_weather',
      server: 'weather-mcp',
      attempt: 2,
      retryOf: 't1',
      startMs: 1720,
      durationMs: 300,
      input: { city: 'Oslo' },
      output: { tempC: -3, sky: 'snow' },
    },
  ],
};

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
    if (existingIds.includes(trace.id)) {
      trace = { ...trace, id: `${trace.id}-imported-${Date.now().toString(36)}` };
    }
    setIssues(null);
    onImport(trace);
  };

  const readFile = async (file: File) => {
    if (file.size > MAX_BYTES) {
      setIssues([{ where: file.name, message: 'This file is larger than 2 MB. Trim large payloads and try again.' }]);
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
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-white">Import your own trace</h2>
        <p id={helpId} className="mt-1 max-w-3xl text-sm text-indigo-200/80">
          Paste JSON or drop a <code className="font-mono">.json</code> file that follows the trace schema documented in the
          README. Everything stays in this browser tab: nothing is uploaded and no model is called.
        </p>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`rounded-xl border-2 border-dashed p-3 transition-colors ${
          dragging ? 'border-indigo-300 bg-indigo-500/10' : 'border-indigo-500/30'
        }`}
      >
        <label htmlFor="trace-json" className="mb-2 block text-sm font-medium text-indigo-100">
          Trace JSON <span className="font-normal text-indigo-200/60">(paste here, or drop a file on this box)</span>
        </label>
        <textarea
          id="trace-json"
          value={text}
          onChange={(e) => setText(e.target.value)}
          spellCheck={false}
          rows={14}
          aria-describedby={`${helpId}${issues ? ` ${errorsId}` : ''}`}
          aria-invalid={issues ? true : undefined}
          placeholder='{ "schemaVersion": "1", "id": "…", "spans": [ … ] }'
          className="block w-full resize-y rounded-lg border border-indigo-400/30 bg-[#0a0920] p-3 font-mono text-[12px] leading-relaxed text-indigo-50 placeholder:text-indigo-300/40"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => validate(text)}
            className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
          >
            Validate and open
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="rounded-lg px-4 py-2 text-sm font-medium text-indigo-100 ring-1 ring-indigo-400/40 hover:bg-indigo-500/20"
          >
            Choose a file…
          </button>
          <button
            type="button"
            onClick={() => {
              setText(JSON.stringify(EXAMPLE, null, 2));
              setIssues(null);
            }}
            className="rounded-lg px-4 py-2 text-sm font-medium text-indigo-100 ring-1 ring-indigo-400/40 hover:bg-indigo-500/20"
          >
            Load a small example
          </button>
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
      </div>

      {issues && (
        <div id={errorsId} role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 p-4">
          <h3 className="text-sm font-semibold text-red-200">
            {issues.length === 1 ? 'One thing to fix' : `${issues.length} things to fix`} before this trace can open
          </h3>
          <ul className="mt-2 space-y-1.5 text-sm">
            {issues.map((issue, i) => (
              <li key={i} className="flex flex-wrap gap-x-2">
                <code className="rounded bg-red-500/15 px-1.5 font-mono text-[12px] text-red-100">{issue.where}</code>
                <span className="text-red-100/90">{issue.message}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
