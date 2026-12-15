import { ChevronFirst, ChevronLast, Maximize2, Pause, Play, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import type { Playback } from '../hooks/usePlayback';
import { SPEEDS } from '../hooks/usePlayback';
import { formatClock } from '../trace/metrics';
import { Divider, IconButton, Segmented } from './ui';

interface Props {
  playback: Playback;
  duration: number;
  zoomed: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
}

export function PlaybackBar({ playback, duration, zoomed, onZoomIn, onZoomOut, onFit }: Props) {
  const { time, playing, speed } = playback;
  const atEnd = time >= duration;
  return (
    <div className="flex flex-wrap items-center gap-x-1 gap-y-2 px-2 py-1.5">
      <div className="flex items-center" role="group" aria-label="Playback">
        <IconButton label="Previous event (←)" onClick={playback.stepBack}>
          <ChevronFirst size={16} />
        </IconButton>
        <button
          type="button"
          onClick={playback.toggle}
          aria-keyshortcuts="Space"
          title={playing ? 'Pause (Space)' : atEnd ? 'Replay from the start (Space)' : 'Play (Space)'}
          className="mx-1 flex h-11 items-center gap-2 rounded-lg bg-brand pr-2 pl-3 text-sm font-semibold text-brand-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_1px_2px_rgb(0_0_0/0.25)] transition-[filter,transform,box-shadow] hover:brightness-110 hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.35),var(--brand-glow)] active:scale-[0.98] sm:h-8"
        >
          {playing ? <Pause size={15} fill="currentColor" /> : atEnd ? <RotateCcw size={15} /> : <Play size={15} fill="currentColor" />}
          <span className="w-[46px] text-left">{playing ? 'Pause' : atEnd ? 'Replay' : 'Play'}</span>
          <kbd aria-hidden="true" className="hidden rounded-[4px] bg-brand-ink/15 px-1 font-mono text-[10.5px] leading-[18px] font-medium sm:inline">Space</kbd>
        </button>
        <IconButton label="Next event (→)" onClick={playback.stepForward}>
          <ChevronLast size={16} />
        </IconButton>
      </div>

      <output
        aria-label="Playhead time"
        className="ml-1 font-mono text-[12.5px] whitespace-nowrap text-fg tabular-nums sm:ml-2"
      >
        {formatClock(time, duration)}
        <span className="text-fg-3"> / {formatClock(duration, duration)}</span>
      </output>

      <Divider />

      <Segmented
        label="Playback speed"
        value={speed}
        onChange={playback.setSpeed}
        options={SPEEDS.map((s) => ({ value: s, label: <span className="font-mono text-xs">{s}×</span>, title: 'Speed ( [ and ] )' }))}
        className="order-last w-full sm:order-none sm:w-auto"
      />

      <span className="flex-1" />

      <div className="flex items-center" role="group" aria-label="Zoom">
        <IconButton label="Zoom out (−)" onClick={onZoomOut} disabled={!zoomed} compact>
          <ZoomOut size={16} />
        </IconButton>
        <IconButton label="Zoom in around the playhead (+)" onClick={onZoomIn} compact>
          <ZoomIn size={16} />
        </IconButton>
        <IconButton label="Fit the whole run (0)" onClick={onFit} disabled={!zoomed} compact>
          <Maximize2 size={15} />
        </IconButton>
      </div>

    </div>
  );
}
