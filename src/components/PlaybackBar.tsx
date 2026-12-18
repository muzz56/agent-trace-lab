import { ChevronFirst, ChevronLast, ListTree, Maximize2, Network, Pause, Play, RotateCcw, Rows2, ZoomIn, ZoomOut } from 'lucide-react';
import type { Playback } from '../hooks/usePlayback';
import { SPEEDS } from '../hooks/usePlayback';
import { formatClock } from '../trace/metrics';
import { Divider, IconButton, Segmented } from './ui';

export type Layout = 'waterfall' | 'split' | 'graph';

interface Props {
  playback: Playback;
  duration: number;
  /** Phones: one row of 44px controls, speed as a single cycling button. */
  compact?: boolean;
  zoomed?: boolean;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  onFit?: () => void;
  layout?: Layout;
  onLayout?: (l: Layout) => void;
}

export function ZoomButtons({ zoomed, onZoomIn, onZoomOut, onFit }: { zoomed: boolean; onZoomIn: () => void; onZoomOut: () => void; onFit: () => void }) {
  return (
    <div className="flex items-center" role="group" aria-label="Zoom">
      <IconButton label="Zoom out" shortcut="−" onClick={onZoomOut} disabled={!zoomed}>
        <ZoomOut size={15} />
      </IconButton>
      <IconButton label="Zoom in around the playhead" shortcut="+" onClick={onZoomIn}>
        <ZoomIn size={15} />
      </IconButton>
      <IconButton label="Fit the whole run" shortcut="0" onClick={onFit} disabled={!zoomed}>
        <Maximize2 size={14} />
      </IconButton>
    </div>
  );
}

/** The run's toolbar: transport, time, speed, zoom and (wide screens) the pane layout. */
export function PlaybackBar({ playback, duration, compact, zoomed = false, onZoomIn, onZoomOut, onFit, layout, onLayout }: Props) {
  const { time, playing, speed } = playback;
  const atEnd = time >= duration;
  const verb = playing ? 'Pause' : atEnd ? 'Replay' : 'Play';
  const nextSpeed = SPEEDS[(SPEEDS.indexOf(speed as (typeof SPEEDS)[number]) + 1) % SPEEDS.length];

  return (
    <div
      role="toolbar"
      aria-label="Playback"
      className={`flex shrink-0 items-center gap-1 border-b border-line bg-surface-2 ${compact ? 'h-12 px-1' : 'min-h-9 flex-wrap px-1.5 py-1'}`}
    >
      <IconButton label="Previous event" shortcut="←" tipPos="start" onClick={playback.stepBack}>
        <ChevronFirst size={16} />
      </IconButton>
      <button
        type="button"
        onClick={playback.toggle}
        aria-keyshortcuts="Space"
        data-tip={`${verb}  Space`}
        className="flex h-11 shrink-0 items-center gap-1.5 rounded-sm bg-brand px-2.5 text-xs font-semibold text-brand-ink hover:brightness-110 active:brightness-95 sm:h-7 sm:px-2"
      >
        {playing ? <Pause size={13} fill="currentColor" /> : atEnd ? <RotateCcw size={13} /> : <Play size={13} fill="currentColor" />}
        <span className="w-[6ch] text-left">{verb}</span>
        <kbd aria-hidden="true" className="hidden rounded-xs border border-brand-ink/30 px-[3px] text-[10px] leading-[14px] font-medium fine:inline">
          Space
        </kbd>
      </button>
      <IconButton label="Next event" shortcut="→" onClick={playback.stepForward}>
        <ChevronLast size={16} />
      </IconButton>

      <output aria-label="Playhead time" className={`ml-1.5 whitespace-nowrap text-fg ${compact ? 'min-w-0 flex-1 truncate text-2xs' : 'text-xs'}`}>
        {formatClock(time, duration)}
        <span className="text-fg-3"> / {formatClock(duration, duration)}</span>
      </output>

      {compact ? (
        <button
          type="button"
          onClick={() => playback.setSpeed(nextSpeed)}
          aria-label={`Playback speed ${speed}×. Change to ${nextSpeed}×`}
          className="h-11 min-w-12 shrink-0 rounded-sm border border-line px-2 text-xs text-fg active:bg-surface-3"
        >
          {speed}×
        </button>
      ) : (
        <>
          <Divider />
          <Segmented
            label="Playback speed"
            value={speed}
            onChange={playback.setSpeed}
            options={SPEEDS.map((s) => ({ value: s, label: `${s}×`, tip: 'Speed  [ ]' }))}
            buttonClassName="sm:px-1.5"
          />
          <span className="flex-1" />
          {onZoomIn && onZoomOut && onFit && <ZoomButtons zoomed={zoomed} onZoomIn={onZoomIn} onZoomOut={onZoomOut} onFit={onFit} />}
          {layout && onLayout && (
            <>
              <Divider />
              <Segmented
                label="Pane layout"
                value={layout}
                onChange={onLayout}
                buttonClassName="sm:w-7 sm:px-0"
                options={[
                  { value: 'waterfall', label: <ListTree size={14} aria-hidden="true" />, ariaLabel: 'Timeline only', tip: 'Timeline  G' },
                  { value: 'split', label: <Rows2 size={14} aria-hidden="true" />, ariaLabel: 'Timeline and graph', tip: 'Timeline + graph  G' },
                  { value: 'graph', label: <Network size={14} aria-hidden="true" />, ariaLabel: 'Graph only', tip: 'Graph  G' },
                ]}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}
