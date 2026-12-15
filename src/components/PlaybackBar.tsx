import type { Playback } from '../hooks/usePlayback';
import { SPEEDS } from '../hooks/usePlayback';
import { formatMs } from '../trace/metrics';

interface Props {
  playback: Playback;
  duration: number;
}

const btn =
  'inline-flex h-10 min-w-10 items-center justify-center rounded-lg px-2.5 text-sm font-medium text-indigo-100 ring-1 ring-indigo-400/30 hover:bg-indigo-500/20 disabled:opacity-40';

export function PlaybackBar({ playback, duration }: Props) {
  const { time, playing, speed } = playback;
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-indigo-500/20 bg-indigo-950/40 p-3 md:flex-row md:items-center">
      <div className="flex items-center gap-2" role="group" aria-label="Playback">
        <button type="button" className={btn} onClick={playback.stepBack} aria-label="Step back to previous event" title="Step back (←)">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M3 3h2v10H3zM13 3v10L6 8z" /></svg>
        </button>
        <button
          type="button"
          className={`${btn} min-w-20 bg-indigo-500/80 text-white ring-indigo-300/60 hover:bg-indigo-400`}
          onClick={playback.toggle}
          aria-label={playing ? 'Pause' : time >= duration ? 'Replay from start' : 'Play'}
          title="Play / pause (Space)"
        >
          {playing ? (
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M4 3h3v10H4zM9 3h3v10H9z" /></svg>
          ) : (
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M4 2.5v11L13 8z" /></svg>
          )}
          <span className="ml-1.5">{playing ? 'Pause' : time >= duration ? 'Replay' : 'Play'}</span>
        </button>
        <button type="button" className={btn} onClick={playback.stepForward} aria-label="Step forward to next event" title="Step forward (→)">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M11 3h2v10h-2zM3 3v10l7-5z" /></svg>
        </button>
      </div>

      <div className="flex min-w-0 flex-1 items-center gap-3">
        <label htmlFor="scrubber" className="sr-only">
          Scrub through the run
        </label>
        <input
          id="scrubber"
          type="range"
          className="scrubber h-2 min-w-0 flex-1 cursor-pointer"
          min={0}
          max={duration}
          step={10}
          value={Math.round(time)}
          aria-valuetext={`${formatMs(time)} of ${formatMs(duration)}`}
          onChange={(e) => {
            playback.pause();
            playback.seek(Number(e.target.value));
          }}
        />
        <span className="w-32 shrink-0 text-right font-mono text-xs tabular-nums text-indigo-100" aria-hidden="true">
          {formatMs(time)} / {formatMs(duration)}
        </span>
      </div>

      <fieldset className="flex items-center gap-1">
        <legend className="sr-only">Playback speed</legend>
        <span className="mr-1 text-xs text-indigo-200/70" aria-hidden="true">
          Speed
        </span>
        {SPEEDS.map((s) => (
          <label
            key={s}
            className={`cursor-pointer rounded-md px-2 py-1 font-mono text-xs ring-1 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-indigo-300 ${
              speed === s ? 'bg-indigo-400 text-indigo-950 ring-indigo-300' : 'text-indigo-100 ring-indigo-400/30 hover:bg-indigo-500/20'
            }`}
          >
            <input
              type="radio"
              name="speed"
              value={s}
              checked={speed === s}
              onChange={() => playback.setSpeed(s)}
              className="sr-only"
            />
            {s}×
          </label>
        ))}
      </fieldset>
    </div>
  );
}
