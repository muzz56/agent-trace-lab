import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { demoTraces } from './fixtures';
import { TraceSchema, type Trace } from './trace/schema';
import { eventTimes, formatMs, traceDuration } from './trace/metrics';
import { usePlayback } from './hooks/usePlayback';
import { useMediaQuery, useReducedMotion } from './hooks/useMediaQuery';
import { PlaybackBar } from './components/PlaybackBar';
import { Counters } from './components/Counters';
import { Waterfall } from './components/Waterfall';
import { FlowGraph } from './components/FlowGraph';
import { Inspector } from './components/Inspector';
import { DiffView } from './components/DiffView';
import { ImportPanel } from './components/ImportPanel';
import { KIND_LABEL, KIND_STYLE } from './components/kinds';
import { SPAN_KINDS } from './trace/schema';

type Route =
  | { view: 'trace'; id: string; span?: string }
  | { view: 'compare'; a: string; b: string }
  | { view: 'import' };

const STORAGE_KEY = 'agent-trace-lab:imported';
const REPO_URL = 'https://github.com/muzz56/agent-trace-lab';

function parseHash(hash: string): Route | null {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  if (parts[0] === 'trace' && parts[1]) return { view: 'trace', id: parts[1], span: parts[2] };
  if (parts[0] === 'compare') return { view: 'compare', a: parts[1] ?? 'travel-run-a', b: parts[2] ?? 'travel-run-b' };
  if (parts[0] === 'import') return { view: 'import' };
  return null;
}

function routeToHash(r: Route): string {
  if (r.view === 'trace')
    return `#/trace/${encodeURIComponent(r.id)}${r.span ? `/${encodeURIComponent(r.span)}` : ''}`;
  if (r.view === 'compare') return `#/compare/${encodeURIComponent(r.a)}/${encodeURIComponent(r.b)}`;
  return '#/import';
}

function loadImported(): Trace[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list.flatMap((item) => {
      const r = TraceSchema.safeParse(item);
      return r.success ? [r.data] : [];
    });
  } catch {
    return [];
  }
}

const isTypingTarget = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.closest('input, textarea, select, [contenteditable="true"]') !== null);

export default function App() {
  const [imported, setImported] = useState<Trace[]>(loadImported);
  const traces = useMemo(() => [...demoTraces, ...imported], [imported]);
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash) ?? { view: 'trace', id: demoTraces[0].id });
  const [lastTraceId, setLastTraceId] = useState(route.view === 'trace' ? route.id : demoTraces[0].id);
  const [graphView, setGraphView] = useState<'waterfall' | 'graph'>('waterfall');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const pendingSpan = useRef<string | undefined>(route.view === 'trace' ? route.span : undefined);
  const reducedMotion = useReducedMotion();
  const isWide = useMediaQuery('(min-width: 1024px)');
  const detailsRef = useRef<HTMLElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);


  const navigate = useCallback((r: Route) => {
    setRoute(r);
    if (r.view === 'trace') setLastTraceId(r.id);
    const hash = routeToHash(r);
    if (window.location.hash !== hash) window.history.pushState(null, '', hash);
  }, []);

  useEffect(() => {
    const onPop = () => {
      const r = parseHash(window.location.hash);
      if (r) {
        setRoute(r);
        if (r.view === 'trace') {
          setLastTraceId(r.id);
          if (r.span) {
            pendingSpan.current = r.span;
            setSelectedId(r.span);
          }
        }
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const trace = traces.find((t) => t.id === lastTraceId) ?? traces[0];

  // On narrow screens the details panel sits below the timeline, so bring it into view on selection.
  const selectSpan = useCallback(
    (id: string) => {
      setSelectedId(id);
      // Keep the URL shareable: #/trace/<trace>/<span>
      const hash = routeToHash({ view: 'trace', id: trace.id, span: id });
      if (window.location.hash !== hash) window.history.replaceState(null, '', hash);
      if (!isWide) {
        window.requestAnimationFrame(() =>
          detailsRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' }),
        );
      }
    },
    [isWide, reducedMotion, trace.id],
  );
  const duration = useMemo(() => traceDuration(trace), [trace]);
  const stops = useMemo(() => eventTimes(trace), [trace]);
  const playback = usePlayback({ duration, stops, reducedMotion });
  const playbackRef = useRef(playback);
  playbackRef.current = playback;

  // Select the run's root span whenever the trace changes.
  useEffect(() => {
    const wanted = pendingSpan.current;
    pendingSpan.current = undefined;
    const root = trace.spans.find((s) => !s.parentId) ?? trace.spans[0];
    setSelectedId(wanted && trace.spans.some((s) => s.id === wanted) ? wanted : root.id);
  }, [trace]);

  // Play the first trace once on arrival, unless the visitor prefers reduced motion.
  const autoplayed = useRef(false);
  useEffect(() => {
    if (autoplayed.current || route.view !== 'trace' || reducedMotion) return;
    const id = window.setTimeout(() => {
      autoplayed.current = true;
      playback.restart();
    }, 400);
    return () => window.clearTimeout(id);
  }, []);

  // Keyboard: Space play/pause, arrows step. Ignored while typing or on form controls.
  useEffect(() => {
    if (route.view !== 'trace') return;
    const onKey = (e: KeyboardEvent) => {
      const playback = playbackRef.current;
      if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return;
      if (e.key === ' ' && !(e.target instanceof HTMLButtonElement) && !(e.target instanceof SVGElement)) {
        e.preventDefault();
        playback.toggle();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        playback.stepForward();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        playback.stepBack();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [route.view]);

  const selectedSpan = trace.spans.find((s) => s.id === selectedId) ?? null;

  const onImport = (t: Trace) => {
    const next = [...imported.filter((x) => x.id !== t.id), t];
    setImported(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* storage full or blocked: keep it for this session only */
    }
    navigate({ view: 'trace', id: t.id });
  };

  const removeImported = (id: string) => {
    const next = imported.filter((x) => x.id !== id);
    setImported(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    navigate({ view: 'trace', id: demoTraces[0].id });
  };

  const isImported = imported.some((t) => t.id === trace.id);

  const tabs: { key: Route['view']; label: string; route: Route }[] = [
    { key: 'trace', label: 'Timeline', route: { view: 'trace', id: trace.id } },
    { key: 'compare', label: 'Compare runs', route: { view: 'compare', a: 'travel-run-a', b: 'travel-run-b' } },
    { key: 'import', label: 'Import trace', route: { view: 'import' } },
  ];

  return (
    <div className="mx-auto flex min-h-screen max-w-[1600px] flex-col px-3 sm:px-5 lg:px-8">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-10 focus:rounded focus:bg-indigo-500 focus:px-3 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>
      <header className="flex flex-col gap-3 py-5 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <svg aria-hidden="true" width="40" height="40" viewBox="0 0 32 32" className="shrink-0">
            <rect width="32" height="32" rx="8" fill="#1e1b4b" />
            <rect x="6" y="8" width="14" height="4" rx="2" fill="#a78bfa" />
            <rect x="11" y="14" width="12" height="4" rx="2" fill="#38bdf8" />
            <rect x="15" y="20" width="11" height="4" rx="2" fill="#f472b6" />
          </svg>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">Agent Trace Lab</h1>
            <p className="text-sm text-indigo-200/75">A visual debugger for AI agent runs that call MCP-style tools.</p>
          </div>
        </div>
        <p
          className="inline-flex shrink-0 items-center gap-2 self-start whitespace-nowrap rounded-full bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-200 ring-1 ring-amber-400/40 md:self-auto"
          role="note"
        >
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-amber-300" />
          Recorded demo traces, no live model calls
        </p>
      </header>

      <nav aria-label="Views" className="mb-4 flex gap-1 overflow-x-auto rounded-xl bg-indigo-950/50 p-1 ring-1 ring-indigo-500/20">
        {tabs.map((t) => (
          <a
            key={t.key}
            href={routeToHash(t.route)}
            onClick={(e) => {
              e.preventDefault();
              navigate(t.route);
            }}
            aria-current={route.view === t.key ? 'page' : undefined}
            className={`flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-center text-sm font-medium transition-colors ${
              route.view === t.key ? 'bg-indigo-500 text-white shadow' : 'text-indigo-200 hover:bg-indigo-500/15'
            }`}
          >
            {t.label}
          </a>
        ))}
      </nav>

      <main id="main" className="flex-1 pb-10">
        {route.view === 'trace' && (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]">
            <section aria-labelledby="trace-heading" className="min-w-0 space-y-3">
              <div className="flex flex-col gap-3 rounded-xl border border-indigo-500/20 bg-indigo-950/40 p-3 sm:flex-row sm:items-end">
                <label className="block min-w-0 flex-1 text-sm">
                  <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-indigo-200/70">Trace</span>
                  <select
                    value={trace.id}
                    onChange={(e) => navigate({ view: 'trace', id: e.target.value })}
                    className="w-full rounded-lg border border-indigo-400/30 bg-indigo-950 px-3 py-2 text-sm text-indigo-50"
                  >
                    <optgroup label="Recorded demo traces">
                      {demoTraces.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                    </optgroup>
                    {imported.length > 0 && (
                      <optgroup label="Imported (this browser)">
                        {imported.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.title}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </label>
                <div className="flex gap-1 rounded-lg bg-indigo-950/70 p-1 ring-1 ring-indigo-500/20" role="group" aria-label="Layout">
                  {(['waterfall', 'graph'] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={graphView === v}
                      onClick={() => setGraphView(v)}
                      className={`rounded-md px-3 py-1.5 text-sm ${
                        graphView === v ? 'bg-indigo-500 text-white' : 'text-indigo-200 hover:bg-indigo-500/15'
                      }`}
                    >
                      {v === 'waterfall' ? 'Timeline' : 'Flow graph'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h2 id="trace-heading" className="text-lg font-semibold text-white">
                  {trace.title}
                </h2>
                {trace.description && <p className="mt-0.5 max-w-3xl text-sm text-indigo-200/80">{trace.description}</p>}
                <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-indigo-300/70">
                  <span>agent: {trace.agent.name}</span>
                  <span>model: {trace.agent.model}</span>
                  <span>task: {trace.task}</span>
                  <span>wall time: {formatMs(duration)}</span>
                  {isImported && (
                    <button
                      type="button"
                      onClick={() => removeImported(trace.id)}
                      className="font-sans text-red-300 underline underline-offset-2 hover:text-red-200"
                    >
                      Remove this imported trace
                    </button>
                  )}
                </p>
              </div>

              <PlaybackBar playback={playback} duration={duration} />
              <Counters trace={trace} time={playback.time} />

              <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-indigo-200/75" aria-label="Legend">
                {SPAN_KINDS.map((k) => (
                  <li key={k} className="flex items-center gap-1.5">
                    <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${KIND_STYLE[k].dot}`} />
                    {KIND_LABEL[k]}
                  </li>
                ))}
                <li className="flex items-center gap-1.5">
                  <span aria-hidden="true" className="bar-error h-2.5 w-4 rounded" />
                  Error
                </li>
                <li className="flex items-center gap-1.5">
                  <span aria-hidden="true" className="h-3 w-px bg-pink-300" />
                  Playhead
                </li>
                <li className="hidden text-indigo-300/60 md:block">Keys: Space play/pause, ← → step</li>
              </ul>

              <div ref={timelineRef} className="scroll-mt-4">
              {graphView === 'waterfall' ? (
                <Waterfall
                  trace={trace}
                  duration={duration}
                  time={playback.time}
                  selectedId={selectedId}
                  onSelect={selectSpan}
                />
              ) : (
                <FlowGraph
                  trace={trace}
                  time={playback.time}
                  selectedId={selectedId}
                  onSelect={selectSpan}
                  reducedMotion={reducedMotion}
                />
              )}
              </div>
            </section>

            <aside
              ref={detailsRef}
              aria-label="Selected span"
              className="min-w-0 scroll-mt-4 rounded-xl border border-indigo-500/20 bg-indigo-950/40 p-4 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:self-start lg:overflow-y-auto"
            >
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-indigo-200/60">Span details</h2>
                {!isWide && (
                  <button
                    type="button"
                    onClick={() =>
                      timelineRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })
                    }
                    className="rounded px-2 py-1 text-xs text-indigo-200 ring-1 ring-indigo-400/30 hover:bg-indigo-500/20"
                  >
                    ↑ Back to timeline
                  </button>
                )}
              </div>
              <Inspector trace={trace} span={selectedSpan} />
            </aside>
          </div>
        )}

        {route.view === 'compare' && (
          <section aria-labelledby="compare-heading" className="space-y-3">
            <div>
              <h2 id="compare-heading" className="text-lg font-semibold text-white">
                Compare two runs of the same task
              </h2>
              <p className="mt-0.5 max-w-3xl text-sm text-indigo-200/80">
                Run A and B of the travel booking show what a fare cache and a prompt change for parallel tool calls did to
                latency, tokens and retries. Choose any two traces to compare.
              </p>
            </div>
            <DiffView
              traces={traces}
              aId={route.a}
              bId={route.b}
              onChange={(a, b) => navigate({ view: 'compare', a, b })}
            />
          </section>
        )}

        {route.view === 'import' && <ImportPanel onImport={onImport} existingIds={traces.map((t) => t.id)} />}
      </main>

      <footer className="border-t border-indigo-500/15 py-5 text-sm text-indigo-200/70">
        <p>Fictional traces. Built with AI-assisted engineering (Claude Code).</p>
        <p className="mt-1">
          <a className="text-indigo-300 underline underline-offset-2 hover:text-indigo-100" href={REPO_URL}>
            Source and trace schema on GitHub
          </a>
          {' · '}
          <a
            className="text-indigo-300 underline underline-offset-2 hover:text-indigo-100"
            href="https://muzz56.github.io/portfolio/"
          >
            Portfolio
          </a>
        </p>
      </footer>
    </div>
  );
}
