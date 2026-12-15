import { useCallback, useEffect, useRef, useState } from 'react';

export const SPEEDS = [0.5, 1, 2, 4, 8] as const;

interface Options {
  duration: number;
  /** Instants that "step" moves between. */
  stops: number[];
  reducedMotion: boolean;
}

/**
 * Drives a playhead through a recorded trace.
 * With reduced motion, playback jumps from event to event instead of sweeping smoothly.
 */
export function usePlayback({ duration, stops, reducedMotion }: Options) {
  const [time, setTime] = useState(duration);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(2);
  const timeRef = useRef(time);
  timeRef.current = time;

  // A new trace starts fully revealed so nothing is hidden before the user presses play.
  useEffect(() => {
    setPlaying(false);
    setTime(duration);
  }, [duration, stops]);

  const nextStop = useCallback(
    (t: number) => stops.find((s) => s > t + 0.5) ?? duration,
    [stops, duration],
  );
  const prevStop = useCallback(
    (t: number) => [...stops].reverse().find((s) => s < t - 0.5) ?? 0,
    [stops],
  );

  useEffect(() => {
    if (!playing) return;
    if (reducedMotion) {
      const id = window.setInterval(() => {
        const next = nextStop(timeRef.current);
        setTime(next);
        if (next >= duration) setPlaying(false);
      }, 700 / speed);
      return () => window.clearInterval(id);
    }
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      const next = Math.min(duration, timeRef.current + dt * speed);
      setTime(next);
      if (next >= duration) {
        setPlaying(false);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, duration, reducedMotion, nextStop]);

  const play = useCallback(() => {
    if (timeRef.current >= duration) setTime(0);
    setPlaying(true);
  }, [duration]);
  const pause = useCallback(() => setPlaying(false), []);
  const toggle = useCallback(() => (playing ? pause() : play()), [playing, play, pause]);
  const stepForward = useCallback(() => {
    setPlaying(false);
    setTime((t) => nextStop(t));
  }, [nextStop]);
  const stepBack = useCallback(() => {
    setPlaying(false);
    setTime((t) => prevStop(t));
  }, [prevStop]);
  const seek = useCallback(
    (t: number) => setTime(Math.max(0, Math.min(duration, t))),
    [duration],
  );
  const restart = useCallback(() => {
    setTime(0);
    setPlaying(true);
  }, []);

  return { time, playing, speed, setSpeed, play, pause, toggle, stepForward, stepBack, seek, restart };
}

export type Playback = ReturnType<typeof usePlayback>;
