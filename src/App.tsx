import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeftRight,
  ChevronFirst,
  ChevronLast,
  FileInput,
  Gauge,
  Keyboard,
  ListTree,
  Maximize2,
  Moon,
  Network,
  Play,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { demoTraces } from './fixtures';
import type { Trace } from './trace/schema';
import { buildRows, eventTimes, formatMs, relativeTime, spanEnd, traceDuration } from './trace/metrics';
import { clampView, zoomView, type View } from './trace/axis';
import { SPEEDS, usePlayback } from './hooks/usePlayback';
import { useMediaQuery, useReducedMotion } from './hooks/useMediaQuery';
import { useTheme } from './hooks/useTheme';
import { PlaybackBar } from './components/PlaybackBar';
import { Counters } from './components/Counters';
import { Waterfall } from './components/Waterfall';
import { Inspector } from './components/Inspector';
import { Minimap } from './components/Minimap';
import { SplitPane } from './components/SplitPane';
import type { Command } from './components/CommandPalette';
import { TopBar, type ViewKey } from './components/TopBar';
import { TraceList } from './components/TraceList';
import { ToastProvider, useToast } from './components/Toasts';
import { Kbd, MOD } from './components/Kbd';
import { Segmented } from './components/ui';
import { CAT_ICON, CAT_LABEL, CAT_TEXT, CATEGORIES, categoryOf } from './components/kinds';

// Parts that do not depend on the playhead skip re-rendering while a trace plays.
const MemoTopBar = memo(TopBar);
const MemoTraceList = memo(TraceList);
const MemoInspector = memo(Inspector);

// Views and dialogs that are not needed for the first paint load on demand.
const FlowGraph = lazy(() => import('./components/FlowGraph').then((m) => ({ default: m.FlowGraph })));
const DiffView = lazy(() => import('./components/DiffView').then((m) => ({ default: m.DiffView })));
const ImportPanel = lazy(() => import('./components/ImportPanel').then((m) => ({ default: m.ImportPanel })));
const CommandPalette = lazy(() => import('./components/CommandPalette').then((m) => ({ default: m.CommandPalette })));
const ShortcutsDialog = lazy(() => import('./components/ShortcutsDialog').then((m) => ({ default: m.ShortcutsDialog })));

type Route =
  | { view: 'trace'; id: string; span?: string }
  | { view: 'compare'; a: string; b: string }
  | { view: 'import' };

const STORAGE_KEY = 'agent-trace-lab:imported';
const DEFAULT_COMPARE = { a: 'travel-run-a', b: 'travel-run-b' };

function parseHash(hash: string): Route | null {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  if (parts[0] === 'trace' && parts[1]) return { view: 'trace', id: parts[1], span: parts[2] };
  if (parts[0] === 'compare') return { view: 'compare', a: parts[1] ?? DEFAULT_COMPARE.a, b: parts[2] ?? DEFAULT_COMPARE.b };
  if (parts[0] === 'import') return { view: 'import' };
  return null;
}

function routeToHash(r: Route): string {
  if (r.view === 'trace') return `#/trace/${encodeURIComponent(r.id)}${r.span ? `/${encodeURIComponent(r.span)}` : ''}`;
  if (r.view === 'compare') return `#/compare/${encodeURIComponent(r.a)}/${encodeURIComponent(r.b)}`;
  return '#/import';
}

function readImported(): unknown[] {
  try {
    const list = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** Saved imports are re-checked with the schema, which is only downloaded when there are any. */
async function loadImported(): Promise<Trace[]> {
  const list = readImported();
  if (list.length === 0) return [];
  const { TraceSchema } = await import('./trace/schema');
  return list.flatMap((item) => {
    const r = TraceSchema.safeParse(item);
    return r.success ? [r.data] : [];
  });
}

function saveImported(list: Trace[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    /* storage blocked: keep for this session only */
  }
}

const isTypingTarget = (el: EventTarget | null) =>
  el instanceof HTMLElement && el.closest('input, textarea, select, [contenteditable="true"]') !== null;

export default function App() {
  return (
    <ToastProvider>
      <Shell />
    </ToastProvider>
  );
}

function Shell() {
  const toast = useToast();
  const { theme, toggle: toggleTheme } = useTheme();
  const reducedMotion = useReducedMotion();
  const isWide = useMediaQuery('(min-width: 1024px)');

  const [imported, setImported] = useState<Trace[]>([]);
  useEffect(() => {
    let live = true;
    void loadImported().then((list) => live && list.length > 0 && setImported(list));
    return () => {
      live = false;
    };
  }, []);
  const traces = useMemo(() => [...demoTraces, ...imported], [imported]);
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash) ?? { view: 'trace', id: demoTraces[0].id });
  const [lastTraceId, setLastTraceId] = useState(route.view === 'trace' ? route.id : demoTraces[0].id);
  const [layout, setLayout] = useState<'waterfall' | 'graph'>('waterfall');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const pendingSpan = useRef<string | undefined>(route.view === 'trace' ? route.span : undefined);
  const detailsRef = useRef<HTMLElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);

  const navigate = useCallback((r: Route) => {
    setRoute(r);
    if (r.view === 'trace') {
      setLastTraceId(r.id);
      if (r.span) {
        pendingSpan.current = r.span;
        setSelectedId(r.span);
      }
    }
    const hash = routeToHash(r);
    if (window.location.hash !== hash) window.history.pushState(null, '', hash);
  }, []);

  useEffect(() => {
    const onPop = () => {
      const r = parseHash(window.location.hash);
      if (!r) return;
      setRoute(r);
      if (r.view === 'trace') {
        setLastTraceId(r.id);
        if (r.span) {
          pendingSpan.current = r.span;
          setSelectedId(r.span);
        }
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const trace = traces.find((t) => t.id === lastTraceId) ?? traces[0];
  const duration = useMemo(() => traceDuration(trace), [trace]);
  const stops = useMemo(() => eventTimes(trace), [trace]);
  const rows = useMemo(() => buildRows(trace), [trace]);
  const playback = usePlayback({ duration, stops, reducedMotion });
  const [view, setViewRaw] = useState<View>({ start: 0, end: duration });
  const setView = useCallback((v: View) => setViewRaw(clampView(v, duration)), [duration]);
  const zoomed = view.start > 0.5 || view.end < duration - 0.5;

  // New trace: fit the view and select the requested span or the run's root.
  useEffect(() => {
    setViewRaw({ start: 0, end: duration });
    const wanted = pendingSpan.current;
    pendingSpan.current = undefined;
    const root = trace.spans.find((s) => !s.parentId) ?? trace.spans[0];
    setSelectedId(wanted && trace.spans.some((s) => s.id === wanted) ? wanted : root.id);
  }, [trace, duration]);

  // While zoomed in, keep the playhead on screen during playback.
  useEffect(() => {
    if (!zoomed || !playback.playing) return;
    const span = view.end - view.start;
    if (playback.time > view.end || playback.time < view.start) {
      setView({ start: playback.time - span * 0.1, end: playback.time + span * 0.9 });
    }
  }, [playback.time, playback.playing, zoomed, view, setView]);

  // Play the first trace once on arrival, unless reduced motion is preferred.
  const autoplayed = useRef(false);
  const restartRef = useRef(playback.restart);
  restartRef.current = playback.restart;
  useEffect(() => {
    if (autoplayed.current || route.view !== 'trace' || reducedMotion) return;
    // Start once the page has settled, so the first paint and fonts are not competing with it.
    const start = () => {
      autoplayed.current = true;
      restartRef.current();
    };
    const ric = window.requestIdleCallback;
    if (ric) {
      const id = ric(start, { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(start, 700);
    return () => window.clearTimeout(id);
  }, [route.view, reducedMotion]);

  const selectSpan = useCallback(
    (id: string, opts: { reveal?: boolean } = {}) => {
      setSelectedId(id);
      const hash = routeToHash({ view: 'trace', id: trace.id, span: id });
      if (window.location.hash !== hash) window.history.replaceState(null, '', hash);
      if (!isWide && opts.reveal) {
        requestAnimationFrame(() =>
          detailsRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' }),
        );
      }
    },
    [isWide, reducedMotion, trace.id],
  );

  const revealSpanInView = useCallback(
    (id: string) => {
      const s = trace.spans.find((x) => x.id === id);
      if (!s) return;
      if (s.startMs < view.start || spanEnd(s) > view.end) {
        const span = Math.max(view.end - view.start, s.durationMs * 1.5);
        const start = s.startMs - (span - s.durationMs) / 2;
        setView({ start, end: start + span });
      }
    },
    [trace, view, setView],
  );

  const moveSelection = useCallback(
    (delta: number) => {
      const idx = rows.findIndex((r) => r.span.id === selectedId);
      const next = rows[Math.max(0, Math.min(rows.length - 1, (idx < 0 ? -1 : idx) + delta))];
      if (next) {
        selectSpan(next.span.id);
        revealSpanInView(next.span.id);
      }
    },
    [rows, selectedId, selectSpan, revealSpanInView],
  );

  const zoomIn = useCallback(() => {
    const anchor = playback.time >= view.start && playback.time <= view.end ? playback.time : (view.start + view.end) / 2;
    setView(zoomView(view, 0.5, anchor, duration));
  }, [playback.time, view, duration, setView]);
  const zoomOut = useCallback(() => setView(zoomView(view, 2, (view.start + view.end) / 2, duration)), [view, duration, setView]);
  const fit = useCallback(() => setView({ start: 0, end: duration }), [duration, setView]);

  const goView = useCallback(
    (v: ViewKey) => {
      if (v === 'trace') navigate({ view: 'trace', id: trace.id });
      else if (v === 'compare')
        navigate({ view: 'compare', ...(route.view === 'compare' ? { a: route.a, b: route.b } : DEFAULT_COMPARE) });
      else navigate({ view: 'import' });
    },
    [navigate, trace.id, route],
  );

  const hrefFor = useCallback(
    (v: ViewKey) =>
      routeToHash(
        v === 'trace' ? { view: 'trace', id: trace.id } : v === 'compare' ? { view: 'compare', ...DEFAULT_COMPARE } : { view: 'import' },
      ),
    [trace.id],
  );

  const cycleSpeed = useCallback(
    (dir: 1 | -1) => {
      const i = SPEEDS.indexOf(playback.speed as (typeof SPEEDS)[number]);
      playback.setSpeed(SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, i + dir))]);
    },
    [playback],
  );

  // ---- Import / remove, both undoable ----
  const onImport = (t: Trace) => {
    const before = imported;
    const next = [...imported.filter((x) => x.id !== t.id), t];
    setImported(next);
    saveImported(next);
    navigate({ view: 'trace', id: t.id });
    toast({
      message: `Opened “${t.title}”`,
      action: {
        label: 'Undo',
        run: () => {
          setImported(before);
          saveImported(before);
          navigate({ view: 'import' });
        },
      },
    });
  };

  const removeImported = useCallback((id: string) => {
    const before = imported;
    const gone = imported.find((x) => x.id === id);
    const next = imported.filter((x) => x.id !== id);
    setImported(next);
    saveImported(next);
    if (trace.id === id) navigate({ view: 'trace', id: demoTraces[0].id });
    toast({
      message: `Removed “${gone?.title ?? id}”`,
      action: {
        label: 'Undo',
        run: () => {
          setImported(before);
          saveImported(before);
        },
      },
    });
  }, [imported, trace.id, navigate, toast]);

  const openTrace = useCallback((id: string) => navigate({ view: 'trace', id }), [navigate]);
  const openImport = useCallback(() => goView('import'), [goView]);
  const openPalette = useCallback(() => setPaletteOpen(true), []);
  const openShortcuts = useCallback(() => setShortcutsOpen(true), []);
  const { pause, seek } = playback;
  const inspectSpan = useCallback(
    (id: string) => {
      selectSpan(id);
      revealSpanInView(id);
    },
    [selectSpan, revealSpanInView],
  );
  const jumpTo = useCallback(
    (t: number) => {
      pause();
      seek(t);
    },
    [pause, seek],
  );
  // Dialogs download on first use and then stay mounted so focus is restored on close.
  const [paletteUsed, setPaletteUsed] = useState(false);
  const [shortcutsUsed, setShortcutsUsed] = useState(false);
  if (paletteOpen && !paletteUsed) setPaletteUsed(true);
  if (shortcutsOpen && !shortcutsUsed) setShortcutsUsed(true);

  // ---- Keyboard ----
  const h = { playback, moveSelection, zoomIn, zoomOut, fit, cycleSpeed, goView, toggleTheme, selectSpan, trace, selectedId, routeView: route.view };
  const handlers = useRef(h);
  handlers.current = h;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const c = handlers.current;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return;
      if (document.querySelector('[role="dialog"]')) return;
      const key = e.key;
      const onControl =
        e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement || e.target instanceof SVGElement;
      const global: Record<string, () => void> = {
        '/': () => setPaletteOpen(true),
        '?': () => setShortcutsOpen(true),
        '1': () => c.goView('trace'),
        '2': () => c.goView('compare'),
        '3': () => c.goView('import'),
        t: () => c.toggleTheme(),
      };
      if (global[key]) {
        e.preventDefault();
        global[key]();
        return;
      }
      if (c.routeView !== 'trace') return;
      if ((key === ' ' || key === 'Enter') && onControl) return;
      const root = c.trace.spans.find((s) => !s.parentId);
      const local: Record<string, () => void> = {
        ' ': () => c.playback.toggle(),
        ArrowRight: () => c.playback.stepForward(),
        ArrowLeft: () => c.playback.stepBack(),
        j: () => c.moveSelection(1),
        k: () => c.moveSelection(-1),
        '[': () => c.cycleSpeed(-1),
        ']': () => c.cycleSpeed(1),
        '+': () => c.zoomIn(),
        '=': () => c.zoomIn(),
        '-': () => c.zoomOut(),
        '0': () => c.fit(),
        g: () => setLayout((l) => (l === 'waterfall' ? 'graph' : 'waterfall')),
        Escape: () => {
          if (root) c.selectSpan(root.id);
        },
        Enter: () => {
          const s = c.trace.spans.find((x) => x.id === c.selectedId);
          if (s) {
            c.playback.pause();
            c.playback.seek(s.startMs);
          }
        },
      };
      if (local[key]) {
        e.preventDefault();
        local[key]();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // ---- Command palette ----
  const commands = useMemo<Command[]>(() => {
    if (!paletteOpen) return [];
    const ic = (node: ReactNode) => node;
    return [
      { id: 'v-trace', group: 'Go to', label: 'Timeline', shortcut: ['1'], icon: ic(<ListTree size={15} />), run: () => goView('trace') },
      { id: 'v-compare', group: 'Go to', label: 'Compare runs', shortcut: ['2'], icon: ic(<ArrowLeftRight size={15} />), run: () => goView('compare') },
      { id: 'v-import', group: 'Go to', label: 'Import a trace', shortcut: ['3'], icon: ic(<FileInput size={15} />), run: () => goView('import') },
      {
        id: 'p-toggle',
        group: 'Playback',
        label: playback.playing ? 'Pause' : 'Play',
        shortcut: ['Space'],
        icon: ic(<Play size={15} />),
        run: () => {
          goView('trace');
          playback.toggle();
        },
      },
      {
        id: 'p-restart',
        group: 'Playback',
        label: 'Replay from the start',
        icon: ic(<RotateCcw size={15} />),
        run: () => {
          goView('trace');
          playback.restart();
        },
      },
      { id: 'p-next', group: 'Playback', label: 'Next event', shortcut: ['→'], icon: ic(<ChevronLast size={15} />), run: playback.stepForward },
      { id: 'p-prev', group: 'Playback', label: 'Previous event', shortcut: ['←'], icon: ic(<ChevronFirst size={15} />), run: playback.stepBack },
      ...SPEEDS.map((s) => ({
        id: `p-speed-${s}`,
        group: 'Playback',
        label: `Speed ${s}×`,
        detail: playback.speed === s ? 'current' : undefined,
        icon: ic(<Gauge size={15} />),
        run: () => playback.setSpeed(s),
      })),
      { id: 'z-in', group: 'View', label: 'Zoom in around the playhead', shortcut: ['+'], icon: ic(<ZoomIn size={15} />), run: zoomIn },
      { id: 'z-out', group: 'View', label: 'Zoom out', shortcut: ['−'], icon: ic(<ZoomOut size={15} />), run: zoomOut },
      { id: 'z-fit', group: 'View', label: 'Fit the whole run', shortcut: ['0'], icon: ic(<Maximize2 size={15} />), run: fit },
      {
        id: 'l-toggle',
        group: 'View',
        label: layout === 'waterfall' ? 'Show the flow graph' : 'Show the timeline',
        shortcut: ['G'],
        icon: ic(<Network size={15} />),
        run: () => {
          goView('trace');
          setLayout((l) => (l === 'waterfall' ? 'graph' : 'waterfall'));
        },
      },
      {
        id: 'theme',
        group: 'View',
        label: theme === 'dark' ? 'Use the light theme' : 'Use the dark theme',
        shortcut: ['T'],
        icon: ic(<Moon size={15} />),
        run: toggleTheme,
      },
      { id: 'keys', group: 'View', label: 'Keyboard shortcuts', shortcut: ['?'], icon: ic(<Keyboard size={15} />), run: () => setShortcutsOpen(true) },
      ...traces.map((t) => ({
        id: `t-${t.id}`,
        group: 'Traces',
        label: t.title,
        detail: `${formatMs(traceDuration(t))} · ${t.spans.length} spans`,
        keywords: `${t.task} ${t.agent.name}`,
        icon: ic(<ListTree size={15} />),
        run: () => navigate({ view: 'trace', id: t.id }),
      })),
      ...rows.map(({ span: s }) => {
        const cat = categoryOf(s);
        const Icon = CAT_ICON[cat];
        return {
          id: `s-${s.id}`,
          group: 'Spans',
          label: s.name,
          detail: [s.server, s.note, `at ${formatMs(s.startMs)}`].filter(Boolean).join(' · '),
          keywords: `${s.id} ${CAT_LABEL[cat]} ${s.error?.code ?? ''}`,
          icon: <Icon size={15} className={CAT_TEXT[cat]} />,
          run: () => {
            if (route.view !== 'trace') navigate({ view: 'trace', id: trace.id, span: s.id });
            selectSpan(s.id, { reveal: true });
            revealSpanInView(s.id);
          },
        };
      }),
    ];
  }, [paletteOpen, goView, playback, zoomIn, zoomOut, fit, layout, theme, toggleTheme, traces, rows, navigate, route.view, trace.id, selectSpan, revealSpanInView]);

  // ---- Layout pieces ----
  const recorded = relativeTime(trace.startedAt);
  const categoryCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of trace.spans) m.set(categoryOf(s), (m.get(categoryOf(s)) ?? 0) + 1);
    return m;
  }, [trace]);
  const isImported = imported.some((t) => t.id === trace.id);

  const timelineHeader = (
    <div className="px-4 pt-4 pb-3 sm:px-5 sm:pt-5">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-3">
        <span className="rounded-[5px] bg-brand-soft px-1.5 font-mono text-[11px] leading-[18px] text-brand-text">{trace.task}</span>
        {recorded && <span>Recorded {recorded}</span>}
        {isImported && (
          <>
            <span aria-hidden="true">·</span>
            <button type="button" onClick={() => removeImported(trace.id)} className="text-danger underline-offset-2 hover:underline">
              Remove import
            </button>
          </>
        )}
      </p>
      <div className="mt-1.5 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <h1 className="text-xl font-semibold tracking-[-0.02em] text-balance text-fg">{trace.title}</h1>
        <Segmented
          label="Layout"
          value={layout}
          onChange={setLayout}
          options={[
            { value: 'waterfall', label: 'Timeline' },
            {
              value: 'graph',
              label: (
                <>
                  Graph
                  <span className="hidden sm:inline">
                    <Kbd>G</Kbd>
                  </span>
                </>
              ),
            },
          ]}
        />
      </div>
      {trace.description && <p className="mt-1 max-w-[72ch] text-sm text-fg-2">{trace.description}</p>}
      <dl className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 font-mono text-[11.5px]">
        {[
          ['agent', trace.agent.name],
          ['model', trace.agent.model],
          ['wall', formatMs(duration)],
          ['spans', String(trace.spans.length)],
        ].map(([k, v]) => (
          <div key={k} className="flex gap-1.5">
            <dt className="text-fg-3">{k}</dt>
            <dd className="text-fg-2">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );

  const legend = (
    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 px-4 py-2.5 text-xs text-fg-2 sm:px-5">
      {CATEGORIES.filter((cat) => categoryCounts.has(cat)).map((cat) => {
        const Icon = CAT_ICON[cat];
        return (
          <span key={cat} className="flex items-center gap-1">
            <Icon size={12} className={CAT_TEXT[cat]} aria-hidden="true" />
            {CAT_LABEL[cat]}
            <span className="font-mono text-fg-3">{categoryCounts.get(cat)}</span>
          </span>
        );
      })}
      <span className="ml-auto hidden items-center gap-1.5 text-fg-3 md:flex">
        <Kbd>j</Kbd>
        <Kbd>k</Kbd> span
        <span className="mx-1" />
        <Kbd>↵</Kbd> seek
        <span className="mx-1" />
        <Kbd>{MOD}</Kbd>
        <Kbd>K</Kbd> search
      </span>
    </div>
  );

  const selectedSpan = trace.spans.find((s) => s.id === selectedId) ?? null;

  const timeline = (
    <section aria-label="Timeline" className={`panel ${isWide ? 'flex h-full min-h-0 flex-col overflow-hidden' : ''}`}>
      {timelineHeader}
      <div className="card mx-2 sm:mx-3">
        <PlaybackBar
          playback={playback}
          duration={duration}
          zoomed={zoomed}
          onZoomIn={zoomIn}
          onZoomOut={zoomOut}
          onFit={fit}
        />
      </div>
      <div className="px-2 pt-2 sm:px-3">
        <Counters trace={trace} time={playback.time} />
      </div>
      <div className="px-2 pt-2 sm:px-3">
        <Minimap
          rows={rows}
          duration={duration}
          time={playback.time}
          view={view}
          onView={(v) => {
            playback.pause();
            setView(v);
          }}
        />
      </div>
      {legend}
      <div
        ref={timelineRef}
        className={`card mx-2 mb-2 scroll-mt-2 sm:mx-3 sm:mb-3 ${isWide ? 'scroll-thin min-h-0 flex-1 overflow-y-auto' : 'overflow-clip'}`}
      >
        {layout === 'waterfall' ? (
          <Waterfall
            trace={trace}
            rows={rows}
            duration={duration}
            time={playback.time}
            view={view}
            selectedId={selectedId}
            onSelect={(id) => selectSpan(id, { reveal: true })}
            onSeek={playback.seek}
            onScrub={playback.pause}
          />
        ) : (
          <div className="p-4">
            <Suspense fallback={<div className="h-64" aria-busy="true" />}>
              <FlowGraph trace={trace} time={playback.time} selectedId={selectedId} onSelect={(id) => selectSpan(id, { reveal: true })} />
            </Suspense>
            <p className="mt-2 text-xs text-fg-3">Columns run left to right in time; stacked nodes ran in parallel.</p>
          </div>
        )}
      </div>
    </section>
  );

  const details = (
    <aside
      ref={detailsRef}
      aria-label="Span details"
      className={`panel scroll-mt-2 ${isWide ? 'scroll-thin h-full overflow-y-auto' : 'overflow-clip'}`}
    >
      <div className="glass sticky top-0 z-10 flex h-11 items-center justify-between rounded-t-[14px] border-b border-line bg-sticky px-4">
        <h2 className="text-xs font-medium text-fg-2">Span details</h2>
        {!isWide && (
          <button
            type="button"
            onClick={() => timelineRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })}
            className="h-11 rounded-md px-2 text-xs text-fg-2 hover:bg-surface-3 hover:text-fg sm:h-9"
          >
            Back to timeline ↑
          </button>
        )}
      </div>
      <MemoInspector trace={trace} span={selectedSpan} onSelect={inspectSpan} onJump={jumpTo} />
    </aside>
  );

  const mobileTracePicker = (
    <div className="panel px-3 py-3">
      <label className="block">
        <span className="mb-1 block text-xs text-fg-3">Trace</span>
        <select
          value={trace.id}
          onChange={(e) => navigate({ view: 'trace', id: e.target.value })}
          className="h-11 w-full rounded-lg border border-line-strong bg-surface-2 px-2.5 text-sm text-fg"
        >
          <optgroup label="Recorded runs">
            {demoTraces.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </optgroup>
          {imported.length > 0 && (
            <optgroup label="Imported">
              {imported.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </label>
    </div>
  );

  const content =
    route.view === 'trace' ? (
      isWide ? (
        <SplitPane left={timeline} right={details} storageKey="agent-trace-lab:inspector-width" rightLabel="span details" initial={380} />
      ) : (
        <>
          {mobileTracePicker}
          {timeline}
          {details}
        </>
      )
    ) : (
      <Suspense fallback={<div className="min-h-dvh" aria-busy="true" />}>
        {route.view === 'compare' ? (
          <DiffView
            traces={traces}
            aId={route.a}
            bId={route.b}
            onChange={(a, b) => navigate({ view: 'compare', a, b })}
            onOpen={(id, span) => navigate({ view: 'trace', id, span })}
          />
        ) : (
          <ImportPanel onImport={onImport} existingIds={traces.map((t) => t.id)} />
        )}
      </Suspense>
    );

  return (
    <div className={isWide ? 'flex h-dvh flex-col gap-2.5 overflow-hidden p-2.5' : 'flex min-h-dvh flex-col gap-2 p-2'}>
      <div className="backdrop" aria-hidden="true" />
      <a href="#main" className="sr-only z-50 rounded-md bg-fg px-3 py-2 text-bg focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <MemoTopBar
        view={route.view}
        onView={goView}
        hrefFor={hrefFor}
        theme={theme}
        onTheme={toggleTheme}
        onPalette={openPalette}
        onShortcuts={openShortcuts}
      />
      <div className={isWide ? 'flex min-h-0 flex-1 gap-2.5' : 'contents'}>
        {isWide && (
          <div className="panel w-60 shrink-0 overflow-hidden">
            <MemoTraceList
              demo={demoTraces}
              imported={imported}
              currentId={route.view === 'trace' ? trace.id : ''}
              onOpen={openTrace}
              onRemove={removeImported}
              onImport={openImport}
            />
          </div>
        )}
        <main
          id="main"
          tabIndex={-1}
          className={
            isWide
              ? `flex min-h-0 min-w-0 flex-1 flex-col ${route.view === 'trace' ? '' : 'panel scroll-thin overflow-y-auto'}`
              : `flex flex-col gap-2 ${route.view === 'trace' ? '' : 'panel overflow-hidden'}`
          }
        >
          {content}
        </main>
      </div>
      {!isWide && (
        <footer className="space-y-1 px-3 pt-2 pb-4 text-xs leading-5 text-fg-3">
          <p>Fictional traces. Built with AI-assisted engineering (Claude Code).</p>
          <p>
            <a className="text-fg-2 underline-offset-2 hover:underline" href="https://github.com/muzz56/agent-trace-lab">
              Source
            </a>
            {' · '}
            <a className="text-fg-2 underline-offset-2 hover:underline" href="https://muzz56.github.io/portfolio/">
              Portfolio
            </a>
          </p>
        </footer>
      )}
      <Suspense fallback={null}>
        {paletteUsed && <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} commands={commands} />}
        {shortcutsUsed && <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />}
      </Suspense>
    </div>
  );
}
